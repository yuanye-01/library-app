<!-- ============================================================
  MBookDetail.vue - 移动端读者页②：详情 + 借阅
  保留现有 borrowBook(book, user) 接口调用方式。
============================================================ -->
<template>
  <div class="m-page">
    <van-nav-bar
      title="图书详情"
      left-text="返回"
      left-arrow
      @click-left="$router.back()"
    />

    <div v-if="bookLoading" class="detail-skeleton">
      <van-skeleton title :row="6" />
    </div>

    <div v-else-if="book" class="detail">
      <div class="d-top">
        <BookCover
          :name="book.name"
          :category="book.category"
          :author="book.author"
          :size="96"
        />

        <div class="d-info">
          <h2 class="d-name">{{ book.name }}</h2>

          <p class="d-line">
            {{ book.author || '作者未知' }}
            ·
            {{ book.publisher || '出版社未知' }}
          </p>

          <van-tag type="primary">
            {{ book.category || '未分类' }}
          </van-tag>

          <p class="d-line stock-line">
            当前库存：
            <strong :class="{ 'stock-empty': stockCount <= 0 }">
              {{ stockCount > 0 ? `${stockCount} 本` : '无货' }}
            </strong>
          </p>
        </div>
      </div>

      <van-notice-bar
        v-if="!isAdmin && !isActiveUser"
        left-icon="warning-o"
        color="#d93025"
        background="#fff1f0"
        text="账号已冻结，无法借阅新图书"
      />

      <van-notice-bar
        v-if="recordsError"
        left-icon="warning-o"
        color="#d93025"
        background="#fff1f0"
        :text="`${recordsError}，点击重试`"
        @click="load"
      />

      <van-notice-bar
        v-if="activeBorrowRecord"
        left-icon="clock-o"
        :color="isOverdue ? '#d93025' : '#ad6800'"
        :background="isOverdue ? '#fff1f0' : '#fffbe8'"
        :text="borrowStatusText"
      />

      <van-cell-group inset title="内容简介">
        <van-cell
          title="简介"
          :label="book.description || '暂无内容简介'"
          class="description-cell"
        />
      </van-cell-group>

      <div class="action-bar">
        <van-button
          plain
          size="normal"
          :type="fav.has(book.id) ? 'warning' : 'default'"
          class="fav-btn"
          @click="fav.toggle(book.id)"
        >
          {{ fav.has(book.id) ? '已收藏' : '收藏' }}
        </van-button>

        <van-tag
          v-if="isAdmin"
          type="warning"
          class="admin-tag"
        >
          管理员账号不参与借阅
        </van-tag>

        <van-button
          v-else
          class="borrow-btn"
          round
          block
          :type="canBorrow ? 'primary' : 'default'"
          :disabled="!canBorrow || borrowing"
          :loading="borrowing"
          @click="openConfirm"
        >
          {{ borrowLabel }}
        </van-button>
      </div>

      <van-dialog
        v-model:show="showConfirm"
        title="确认借阅"
        :message="confirmMessage"
        show-cancel-button
        confirm-button-text="确认借阅"
        cancel-button-text="再想想"
        @confirm="borrow"
      />

      <van-dialog
        v-model:show="showOK"
        title="借阅成功"
        message="已登记借阅记录，请按时归还。"
        confirm-button-text="好的"
      />

      <van-dialog
        v-model:show="showError"
        title="借阅失败"
        :message="errorMsg"
        confirm-button-text="知道了"
      />
    </div>

    <div v-else-if="error" class="state-box">
      <van-empty
        image="network"
        description="图书加载失败"
      >
        <p class="error-text">{{ error }}</p>
        <van-button
          type="primary"
          size="small"
          round
          @click="load"
        >
          重新加载
        </van-button>
      </van-empty>
    </div>

    <div v-else-if="loaded" class="state-box">
      <van-empty description="没有找到这本书，可能已被下架或删除" />
    </div>
  </div>
</template>

<script>
import { borrowBook, fetchBorrowsByUser } from '../../api/borrow'
import { fetchBook } from '../../api/books'
import { useUserStore } from '../../stores/user'
import { useFavoritesStore } from '../../stores/favorites'
import BookCover from '../../components/BookCover.vue'

const ACTIVE_BORROW_STATUSES = new Set(['borrowed', 'overdue'])

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  )
}

function formatLocalDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default {
  name: 'MBookDetailView',

  components: {
    BookCover
  },

  data() {
    return {
      user: useUserStore(),
      fav: useFavoritesStore(),

      book: null,
      bookLoading: true,
      loaded: false,
      error: '',

      myRecords: [],
      recordsReady: false,
      recordsError: '',

      borrowing: false,

      showConfirm: false,
      showOK: false,
      showError: false,
      errorMsg: '',

      // 用于处理快速切换图书时的请求竞态
      requestSeq: 0
    }
  },

  computed: {
    isAdmin() {
      return this.user.role === 'admin' || !!this.user.isAdmin
    },

    isReader() {
      if (this.user.role) {
        return this.user.role === 'reader'
      }

      return !this.isAdmin
    },

    isActiveUser() {
      // 如果旧登录数据没有保存 status，则默认不阻止使用页面。
      if (!this.user.status) return true
      return this.user.status === 'active'
    },

    stockCount() {
      const stock = Number(this.book?.stock)
      return Number.isFinite(stock) ? stock : 0
    },

    activeBorrowRecord() {
      if (!this.book) return null

      const bookId = String(this.book.id)

      return (
        this.myRecords.find((record) => {
          return (
            String(record.bookId) === bookId &&
            ACTIVE_BORROW_STATUSES.has(record.status)
          )
        }) || null
      )
    },

    alreadyBorrowed() {
      return !!this.activeBorrowRecord
    },

    isOverdue() {
      const record = this.activeBorrowRecord
      if (!record) return false

      if (record.status === 'overdue') {
        return true
      }

      if (!record.dueDate) {
        return false
      }

      const due = new Date(`${record.dueDate}T23:59:59`)
      if (Number.isNaN(due.getTime())) {
        return false
      }

      return due.getTime() < Date.now()
    },

    canBorrow() {
      return (
        this.isReader &&
        this.isActiveUser &&
        !!this.book &&
        this.recordsReady &&
        !this.recordsError &&
        this.stockCount > 0 &&
        !this.alreadyBorrowed
      )
    },

    borrowLabel() {
      if (this.isAdmin) {
        return '管理员不参与借阅'
      }

      if (!this.isReader) {
        return '当前账号不可借阅'
      }

      if (!this.isActiveUser) {
        return this.user.status === 'frozen'
          ? '账号已冻结'
          : '账号状态不可借阅'
      }

      if (!this.book) {
        return '图书不存在'
      }

      if (this.recordsError) {
        return '借阅状态获取失败'
      }

      if (!this.recordsReady) {
        return '正在检查借阅状态'
      }

      if (this.stockCount <= 0) {
        return '库存不足'
      }

      if (this.alreadyBorrowed) {
        return this.isOverdue
          ? '已在借阅中（已逾期）'
          : '已在借阅中'
      }

      return '立即借阅'
    },

    borrowStatusText() {
      const record = this.activeBorrowRecord
      if (!record) return ''

      const dueText = record.dueDate
        ? `应还日期：${record.dueDate}`
        : '应还日期未知'

      return this.isOverdue
        ? `已借阅；${dueText}；当前已逾期`
        : `已借阅；${dueText}`
    },

    dueDate() {
      const date = new Date()
      date.setDate(date.getDate() + 30)
      return formatLocalDate(date)
    },

    confirmMessage() {
      if (!this.book) return ''

      return (
        `确认借阅《${this.book.name}》？` +
        `借期 30 天，预计应还日期 ${this.dueDate}。`
      )
    }
  },

  watch: {
    '$route.params.id': {
      immediate: true,
      handler() {
        this.load()
      }
    }
  },

  beforeUnmount() {
    this.requestSeq += 1
  },

  methods: {
    async load() {
      const requestId = ++this.requestSeq
      const routeId = this.$route.params.id

      this.bookLoading = true
      this.loaded = false
      this.error = ''
      this.showConfirm = false

      this.book = null
      this.myRecords = []
      this.recordsReady = false
      this.recordsError = ''

      const isLatest = () => {
        return (
          requestId === this.requestSeq &&
          String(routeId) === String(this.$route.params.id)
        )
      }

      try {
        const book = await fetchBook(routeId)
        if (!isLatest()) return

        this.book = book || null
        this.bookLoading = false
        this.loaded = true

        if (!this.book) {
          this.recordsReady = true
          return
        }

        if (this.isAdmin) {
          this.recordsReady = true
          return
        }

        if (!this.user.id) {
          this.recordsError = '缺少当前用户信息'
          return
        }

        try {
          const records = await fetchBorrowsByUser(this.user.id)
          if (!isLatest()) return

          this.myRecords = Array.isArray(records) ? records : []
          this.recordsReady = true
        } catch (recordsRequestError) {
          if (!isLatest()) return

          this.recordsError = getErrorMessage(
            recordsRequestError,
            '借阅状态获取失败'
          )
          this.recordsReady = false
        }
      } catch (bookRequestError) {
        if (!isLatest()) return

        this.error = getErrorMessage(
          bookRequestError,
          '图书加载失败，请稍后重试'
        )
      } finally {
        if (isLatest()) {
          this.bookLoading = false
          this.loaded = true
        }
      }
    },

    openConfirm() {
      if (!this.canBorrow || this.borrowing) return
      this.showConfirm = true
    },

    async borrow() {
      if (!this.canBorrow || this.borrowing) return

      const currentRouteId = String(this.$route.params.id)
      const borrowTargetBook = this.book
      const borrowTargetUser = this.user

      // 用户可能在确认框打开期间切换了图书
      if (!borrowTargetBook) return
      if (String(borrowTargetBook.id) !== currentRouteId) return

      this.borrowing = true

      try {
        // 保留项目当前已有的接口签名
        await borrowBook(borrowTargetBook, borrowTargetUser)

        if (String(this.$route.params.id) === currentRouteId) {
          this.showOK = true
          await this.load()
        }
      } catch (borrowRequestError) {
        this.errorMsg = getErrorMessage(
          borrowRequestError,
          '借阅失败，请稍后重试'
        )
        this.showError = true
      } finally {
        this.borrowing = false
      }
    }
  }
}
</script>

<style scoped>
.m-page {
  background: #f7f8fa;
  min-height: 100vh;
  padding-bottom: calc(18px + env(safe-area-inset-bottom));
}

.detail-skeleton {
  margin: 12px;
  padding: 18px;
  border-radius: 10px;
  background: #fff;
}

.detail {
  padding-bottom: 10px;
}

.d-top {
  display: flex;
  gap: 16px;
  padding: 18px 16px;
  background: #fff;
}

.d-info {
  flex: 1;
  min-width: 0;
}

.d-name {
  margin: 0 0 8px;
  color: #323233;
  font-size: 18px;
  line-height: 1.45;
}

.d-line {
  margin: 7px 0;
  color: #646566;
  font-size: 13px;
  line-height: 1.6;
}

.stock-line {
  margin-top: 12px;
}

.stock-empty {
  color: #ee0a24;
}

.description-cell :deep(.van-cell__label) {
  margin-top: 6px;
  color: #646566;
  font-size: 13px;
  line-height: 1.8;
  white-space: normal;
}

.action-bar {
  position: sticky;
  bottom: 0;
  z-index: 10;
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 18px;
  padding:
    12px
    16px
    calc(12px + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 -4px 12px rgba(20, 35, 50, 0.06);
  backdrop-filter: blur(8px);
}

.fav-btn {
  flex-shrink: 0;
}

.borrow-btn {
  flex: 1;
}

.admin-tag {
  margin: 0 auto;
}

.state-box {
  padding-top: 36px;
}

.error-text {
  max-width: 260px;
  margin: 0 auto 16px;
  color: #969799;
  font-size: 13px;
  line-height: 1.6;
}
</style>