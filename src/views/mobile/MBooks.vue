<!-- ============================================================
  MBooks.vue - 移动端读者页①：图书检索
  van-search + van-dropdown-menu + computed 本地过滤
============================================================ -->
<template>
  <div class="m-page">
    <van-nav-bar title="图书检索" />

    <van-search
      v-model="keyword"
      placeholder="搜索书名 / 作者"
      shape="round"
      background="#ffffff"
    />

    <van-dropdown-menu>
      <van-dropdown-item
        v-model="category"
        :options="categoryOptions"
      />
    </van-dropdown-menu>

    <p v-if="loaded && !error" class="result-count">
      共 {{ filtered.length }} 种图书
    </p>

    <div v-if="loading" class="skeleton-list">
      <van-skeleton
        v-for="index in 4"
        :key="index"
        title
        :row="2"
        class="skeleton"
      />
    </div>

    <div
      v-else-if="error"
      class="state-box"
    >
      <van-empty
        image="network"
        description="图书加载失败"
      >
        <p class="error-text">{{ error }}</p>
        <van-button
          type="primary"
          size="small"
          round
          @click="loadBooks"
        >
          重新加载
        </van-button>
      </van-empty>
    </div>

    <div v-else class="book-list">
      <div
        v-for="row in filtered"
        :key="row.id"
        class="card-wrap"
        role="button"
        tabindex="0"
        :aria-label="`查看《${row.name}》详情`"
        @click="goDetail(row)"
        @keydown.enter.prevent="goDetail(row)"
      >
        <van-card>
          <template #thumb>
            <BookCover
              :name="row.name"
              :category="row.category"
              :author="row.author"
              :size="56"
            />
          </template>

          <template #title>
            <span class="b-name">{{ row.name }}</span>
          </template>

          <template #desc>
            <span class="b-author">
              {{ row.author || '作者未知' }}
              ·
              {{ row.publisher || '出版社未知' }}
            </span>
          </template>

          <template #price>
            <van-tag type="primary" plain>
              {{ row.category || '未分类' }}
            </van-tag>
          </template>

          <template #num>
            <van-tag
              :type="Number(row.stock) > 0 ? 'success' : 'danger'"
            >
              {{
                Number(row.stock) > 0
                  ? `可借 ${row.stock}`
                  : '无货'
              }}
            </van-tag>
          </template>
        </van-card>
      </div>

      <van-empty
        v-if="loaded && filtered.length === 0"
        image="search"
        :description="emptyDescription"
      >
        <van-button
          v-if="keyword || category"
          type="primary"
          size="small"
          round
          @click="clearFilters"
        >
          清空筛选条件
        </van-button>
      </van-empty>
    </div>
  </div>
</template>

<script>
import { fetchBooks } from '../../api/books'
import BookCover from '../../components/BookCover.vue'

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  )
}

export default {
  name: 'MBooksView',

  components: {
    BookCover
  },

  data() {
    return {
      books: [],
      keyword: '',
      category: '',

      loading: true,
      loaded: false,
      error: '',

      // 防止组件销毁后旧请求继续修改状态
      requestSeq: 0
    }
  },

  computed: {
    filtered() {
      const keyword = String(this.keyword || '')
        .trim()
        .toLowerCase()

      return this.books.filter((book) => {
        const name = String(book?.name || '').toLowerCase()
        const author = String(book?.author || '').toLowerCase()

        const matchesKeyword =
          !keyword ||
          name.includes(keyword) ||
          author.includes(keyword)

        const matchesCategory =
          !this.category ||
          book?.category === this.category

        return matchesKeyword && matchesCategory
      })
    },

    categoryOptions() {
      const categories = this.books
        .map((book) => book?.category)
        .filter(Boolean)

      return [
        { text: '全部分类', value: '' },
        ...[...new Set(categories)]
          .sort()
          .map((category) => ({
            text: category,
            value: category
          }))
      ]
    },

    emptyDescription() {
      if (this.books.length === 0) {
        return '暂无图书'
      }

      if (this.keyword && this.category) {
        return '没有同时匹配关键词和分类的图书'
      }

      if (this.keyword) {
        return '没有匹配关键词的图书'
      }

      if (this.category) {
        return '该分类下暂无图书'
      }

      return '没有匹配的图书'
    }
  },

  mounted() {
    this.loadBooks()
  },

  beforeUnmount() {
    this.requestSeq += 1
  },

  methods: {
    async loadBooks() {
      const requestId = ++this.requestSeq

      this.loading = true
      this.loaded = false
      this.error = ''
      this.books = []

      try {
        const books = await fetchBooks()
        if (requestId !== this.requestSeq) return

        this.books = Array.isArray(books) ? books : []
      } catch (requestError) {
        if (requestId !== this.requestSeq) return

        this.error = getErrorMessage(
          requestError,
          '图书加载失败，请稍后重试'
        )
      } finally {
        if (requestId === this.requestSeq) {
          this.loading = false
          this.loaded = true
        }
      }
    },

    clearFilters() {
      this.keyword = ''
      this.category = ''
    },

    goDetail(row) {
      if (row?.id === undefined || row?.id === null) {
        return
      }

      const id = encodeURIComponent(String(row.id))
      this.$router.push(`/m/book/${id}`)
    }
  }
}
</script>

<style scoped>
.m-page {
  background: #f7f8fa;
  min-height: 100vh;
  padding-bottom: calc(20px + env(safe-area-inset-bottom));
}

.result-count {
  margin: 0;
  padding: 8px 16px;
  color: #969799;
  font-size: 12px;
  text-align: right;
}

.book-list {
  padding: 2px 0 20px;
}

.card-wrap {
  margin: 10px 8px;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 2px 8px rgba(20, 35, 50, 0.04);
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

.card-wrap:active {
  transform: scale(0.99);
  box-shadow: 0 1px 4px rgba(20, 35, 50, 0.08);
}

.card-wrap :deep(.van-card) {
  background: #fff;
  padding: 12px;
}

.card-wrap :deep(.van-card__title) {
  line-height: 1.5;
}

.b-name {
  color: #323233;
  font-size: 14px;
  font-weight: 700;
}

.b-author {
  color: #646566;
  font-size: 12px;
}

.skeleton-list {
  padding: 8px;
}

.skeleton {
  margin-bottom: 8px;
  padding: 18px;
  border-radius: 10px;
  background: #fff;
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