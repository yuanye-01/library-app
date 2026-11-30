<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2 class="page-title">图书列表</h2>
        <p class="page-sub">{{ pageSub }}</p>
      </div>
    </div>

    <el-card v-loading="loading">
      <div class="toolbar">
        <el-input v-model="keyword" placeholder="搜索书名 / 作者" clearable :prefix-icon="Search" class="search-input" />
        <el-select v-model="category" placeholder="全部分类" clearable class="cat-select">
          <el-option v-for="c in categories" :key="c" :label="c" :value="c" />
        </el-select>
        <div class="toolbar-btns">
          <el-button v-if="user.isAdmin" type="primary" plain @click="$router.push('/admin/books')">管理藏书</el-button>
          <el-button plain @click="$router.push('/m/books')">移动端视图</el-button>
        </div>
      </div>

      <el-table :data="filtered" border stripe class="book-table" @row-click="goDetail">
        <el-table-column label="封面" width="70">
          <template #default="{ row }">
            <BookCover :name="row.name" :category="row.category" :author="row.author" :size="34" />
          </template>
        </el-table-column>
        <el-table-column prop="name" label="书名" min-width="230" show-overflow-tooltip />
        <el-table-column prop="author" label="作者" width="140" show-overflow-tooltip />
        <el-table-column label="分类" width="130">
          <template #default="{ row }">
            <el-tag>{{ row.category }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="publisher" label="出版社" width="150" show-overflow-tooltip />
        <el-table-column label="库存" width="100">
          <template #default="{ row }">
            <el-tag :type="row.stock > 0 ? 'success' : 'danger'">
              {{ row.stock > 0 ? '可借 ' + row.stock : '无货' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="收藏" width="70">
          <template #default="{ row }">
            <el-button
              size="small"
              circle
              :type="fav.has(row.id) ? 'warning' : 'default'"
              :icon="fav.has(row.id) ? StarFilled : Star"
              @click.stop="fav.toggle(row.id)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90">
          <template #default="{ row }">
            <el-button size="small" @click.stop="goDetail(row)">详情</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty :description="emptyText" :image-size="88" />
        </template>
      </el-table>

      <p class="muted result-line">{{ resultText }}</p>
    </el-card>
  </div>
</template>

<script>
import { Search, Star, StarFilled } from '@element-plus/icons-vue'
import { fetchBooks } from '../api/books'
import { useUserStore } from '../stores/user'
import { useFavoritesStore } from '../stores/favorites'
import BookCover from '../components/BookCover.vue'

export default {
  name: 'BooksView',
  components: { BookCover },

  // Pinia 在 Options API 下的标准用法：在 setup() 里取 store 并 return。
  // 不再塞进 data()，避免 store 这种“已经是响应式的对象”再被 data 二次包一层。
  // 图标组件对象也从这里暴露给模板，data 里只留真正的页面状态。
  setup() {
    const user = useUserStore()
    const fav = useFavoritesStore()
    return { user, fav, Search, Star, StarFilled }
  },

  data() {
    return {
      books: [], // 全量在架图书（一次拉取，之后搜索/筛选全部纯前端计算）
      keyword: '',
      category: '',
      loading: false
    }
  },

  computed: {
    pageSub() {
      return this.loading
        ? '正在加载图书数据…'
        : `共 ${this.filtered.length} 种在架图书 · 点击行查看详情`
    },

    // 关键词（书名/作者模糊）× 分类（全等）双重过滤。
    // computed 自带缓存：books / keyword / category 任一变化才重算。
    // 书名、作者对 null/undefined 做了容错——否则一条脏数据会让整个渲染报错白屏。
    filtered() {
      const kw = this.keyword.trim().toLowerCase()
      const cat = this.category
      return this.books.filter((b) => {
        const name = String(b.name ?? '').toLowerCase()
        const author = String(b.author ?? '').toLowerCase()
        const hitKw = !kw || name.includes(kw) || author.includes(kw)
        const hitCat = !cat || b.category === cat
        return hitKw && hitCat
      })
    },

    // 分类下拉选项：过滤掉空值，并按中文（拼音）排序，比默认的码位排序更符合直觉
    categories() {
      return [...new Set(this.books.map((b) => b.category).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'zh-Hans-CN')
      )
    },

    // 空状态文案：区分“真没数据”和“筛选无结果”
    emptyText() {
      if (!this.books.length) return '暂无图书数据'
      return this.keyword.trim() || this.category
        ? '没有符合条件的图书，换个关键词或分类试试'
        : '书架暂时是空的'
    },

    resultText() {
      const total = this.books.length
      const shown = this.filtered.length
      const isFiltering = Boolean(this.keyword.trim() || this.category)
      const tip = 'computed：关键词 + 分类双重过滤，无额外请求'
      return isFiltering && shown !== total
        ? `筛选出 ${shown} 种（共 ${total} 种）· ${tip}`
        : `共 ${total} 种图书 · ${tip}`
    }
  },

  mounted() {
    this.load()
  },

  methods: {
    async load() {
      this.loading = true
      try {
        const list = await fetchBooks()
        // 容错：接口偶尔返回包了一层的数据或 null 时，保证 books 一定是数组，
        // 否则 computed 里的 .filter 会直接把页面崩掉
        this.books = Array.isArray(list) ? list : []
      } catch (e) {
        /* 失败提示由 axios 拦截器统一弹出，表格留空不崩 */
      } finally {
        // 无论成功失败都要复位 loading，失败时页面才不会一直转圈
        this.loading = false
      }
    },

    goDetail(row) {
      if (!row || row.id == null) return
      this.$router.push('/book/' + row.id)
    }
  }
}
</script>

<style scoped>
.page-head { margin-bottom: 14px; }
.page-title { color: var(--brand); font-size: 20px; }
.page-sub { color: #909399; font-size: 13px; margin-top: 4px; }
.toolbar { display: flex; gap: 12px; margin-bottom: 14px; align-items: center; }
.search-input { width: 260px; }
.cat-select { width: 160px; }
.toolbar-btns { margin-left: auto; }
.book-table :deep(tbody tr) { cursor: pointer; }
.result-line { margin: 12px 0 0; text-align: right; }
</style>
