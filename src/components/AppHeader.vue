<!-- ============================================================
  AppHeader.vue —— 全站顶部导航（通用组件层）
  菜单按角色出：管理员看到"图书管理 / 统计面板"，读者看到"我的借阅"；
  退出按钮调 Pinia 的 logout 清登录态，守卫自然把人拦回 /login。
============================================================ -->
<template>
  <header class="app-header">
    <div class="brand" @click="$router.push('/books')">
      <span class="brand-logo">📖</span>
      <span class="brand-name">图书借阅管理系统</span>
    </div>
    <el-menu mode="horizontal" :default-active="activePath" router :ellipsis="false" class="menu">
      <el-menu-item index="/books">图书列表</el-menu-item>
      <template v-if="user.isAdmin">
        <el-menu-item index="/admin/books">图书管理</el-menu-item>
        <el-menu-item index="/admin/readers">读者管理</el-menu-item>
        <el-menu-item index="/admin/stats">统计面板</el-menu-item>
      </template>
      <el-menu-item v-else index="/center/borrowed">我的借阅</el-menu-item>
      <el-menu-item index="/m/books">移动端</el-menu-item>
    </el-menu>
    <div class="user-box">
      <span class="user-chip" @click="$router.push('/center/profile')">
        <span class="avatar">{{ avatarChar }}</span>
        <span class="user-name">{{ user.name }}（{{ user.isAdmin ? '管理员' : '读者' }}）</span>
      </span>
      <el-button size="small" plain @click="logout">退出登录</el-button>
    </div>
  </header>
</template>

<script>
import { useUserStore } from '../stores/user'
import { ElMessage } from 'element-plus'
import 'element-plus/es/components/message/style/css'

export default {
  name: 'AppHeader',
  data() {
    return { user: useUserStore() }
  },
  computed: {
    // 详情页 /book/:id 时也让"图书列表"保持高亮
    activePath() {
      if (this.$route.path.startsWith('/book/')) return '/books'
      if (this.$route.path.startsWith('/center/')) return '/center/borrowed'
      return this.$route.path
    },
    // 头像取姓名末字，一目了然又不用传图片
    avatarChar() {
      return this.user.name ? this.user.name.slice(-1) : '?'
    }
  },
  methods: {
    logout() {
      this.user.logout()
      ElMessage.success('已退出登录')
      this.$router.push('/login')
    }
  }
}
</script>

<style scoped>
/* 吸顶 + 毛玻璃：滚动长表格时导航也贴在顶上 */
.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 24px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(10px);
  box-shadow: 0 1px 6px rgba(26, 82, 118, 0.1);
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  white-space: nowrap;
}
.brand-logo { font-size: 20px; }
.brand-name {
  font-size: 17px;
  font-weight: 700;
  color: var(--brand);
}
.menu { flex: 1; border-bottom: none; }
.user-box { display: flex; align-items: center; gap: 12px; white-space: nowrap; }
.user-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 12px 4px 4px;
  border-radius: 999px;
  background: #f2f6fa;
  transition: background 0.2s;
}
.user-chip:hover { background: #e8f0f7; }
.avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: #fff;
  background: var(--brand-light);
}
.user-name { color: #475769; }
</style>
