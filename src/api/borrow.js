// ============================================================
// api/borrow.js - 借还业务（F4 核心动线）
// ============================================================
import { db } from './db'

const ACTIVE_BORROW_STATUSES = new Set(['borrowed', 'overdue'])

// 本地日期，避免 toISOString() 在 UTC 和本地时区之间产生日期偏移
function formatLocalDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return year + '-' + month + '-' + day
}

function today() {
  return formatLocalDate(new Date())
}

// 日期加 n 天
function plusDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return formatLocalDate(d)
}

// E6 超期判定：在借且应还日期早于今天
export function isOverdue(record) {
  return ACTIVE_BORROW_STATUSES.has(record.status) && record.dueDate < today()
}

export const fetchBorrows = () => db.getBorrows()
export const fetchBorrowsByUser = (userId) => db.getBorrowsByUser(userId)

// 借阅上限：每位读者同时在借上限
export const MAX_BORROW = 5

// 借书：校验 -> 建记录 -> 减库存
export async function borrowBook(book, user) {
  if (!book?.id) {
    throw new Error('缺少图书编号，无法借阅')
  }
  if (user.role !== 'reader') {
    throw new Error('只有读者账号可以借阅图书')
  }
  if (user.status === 'frozen') {
    throw new Error('账号已被冻结，暂时无法借阅，请联系管理员')
  }

  // 使用数据库中的最新库存，避免页面旧对象覆盖新库存
  const latestBook = await db.getBook(book.id)
  if (!latestBook) {
    throw new Error('图书不存在或已下架')
  }

  const stock = Number(latestBook.stock)
  if (!Number.isFinite(stock) || stock <= 0) {
    throw new Error('库存不足，这本书暂时借不了')
  }

  const mine = await db.getBorrowsByUser(user.id)
  const active = mine.filter((r) => ACTIVE_BORROW_STATUSES.has(r.status))

  if (active.some((r) => String(r.bookId) === String(latestBook.id))) {
    throw new Error('同一本书在借期间不能重复借阅')
  }
  if (active.length >= MAX_BORROW) {
    throw new Error('借阅数量已达上限（每人最多 ' + MAX_BORROW + ' 本），请先归还再借')
  }

  const borrowDate = today()
  const record = await db.createBorrow({
    bookId: latestBook.id,
    userId: user.id,
    borrowDate,
    dueDate: plusDays(borrowDate, 30),
    status: 'borrowed'
  })

  await db.updateBook(latestBook.id, {
    ...latestBook,
    stock: stock - 1
  })

  return record
}

// 还书：记录置 returned -> 按记录中的 bookId 重新读取图书并加库存
export async function returnBook(record) {
  if (!record?.id) {
    throw new Error('缺少借阅记录编号，无法归还')
  }

  // 重新读取记录，防止页面传入过期状态或重复点击造成重复加库存
  const records = await db.getBorrows()
  const latestRecord = records.find(
    (item) => String(item.id) === String(record.id)
  )

  if (!latestRecord) {
    throw new Error('借阅记录不存在')
  }
  if (latestRecord.status === 'returned') {
    throw new Error('这本书已经归还，请勿重复操作')
  }
  if (!ACTIVE_BORROW_STATUSES.has(latestRecord.status)) {
    throw new Error('当前借阅记录不能执行还书')
  }

  const latestBook = await db.getBook(latestRecord.bookId)
  if (!latestBook) {
    throw new Error('对应的图书不存在，无法恢复库存')
  }

  const stock = Number(latestBook.stock)
  if (!Number.isFinite(stock)) {
    throw new Error('图书库存数据异常，无法恢复库存')
  }

  const updatedRecord = await db.updateBorrow(latestRecord.id, {
    ...latestRecord,
    status: 'returned',
    returnDate: today()
  })

  if (!updatedRecord) {
    throw new Error('更新借阅记录失败')
  }

  const updatedBook = await db.updateBook(latestBook.id, {
    ...latestBook,
    stock: stock + 1
  })

  if (!updatedBook) {
    // 尽量回滚记录，避免出现已归还但库存未恢复的状态
    await db.updateBorrow(latestRecord.id, latestRecord).catch(() => {})
    throw new Error('恢复图书库存失败')
  }

  return {
    record: updatedRecord,
    book: updatedBook
  }
}
