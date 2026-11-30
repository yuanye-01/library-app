// ============================================================
// router/index.js —— 路由表 + 全局前置守卫（F1 权限控制）
// ① 懒加载：所有页面 () => import('...')，访问到才下载；
// ② 嵌套路由：/center 下挂 borrowed、profile 两个子页；
// ③ 守卫：未登录访问受保护页 → 转登录页并记住来路；
//    非管理员访问 /admin → 弹回 /books。
// ============================================================
import { createRouter, createWebHashHistory } from 'vue-router'
import { useUserStore } from '../stores/user'

// 复用片段：两类权限标签抽出来，路由表里不用反复抄写
const needAuth = { requiresAuth: true }
const needAdmin = { requiresAuth: true, requiresAdmin: true }

const routes = [
  { path: '/', redirect: '/books' },
  { path: '/login', component: () => import('../views/Login.vue'), meta: { title: '登录' } },
  { path: '/register', component: () => import('../views/Register.vue'), meta: { title: '读者注册' } },

  // ---------- 读者与管理员共用区域（需登录） ----------
  { path: '/books', component: () => import('../views/Books.vue'), meta: { ...needAuth, title: '图书列表' } },
  { path: '/book/:id', component: () => import('../views/BookDetail.vue'), meta: { ...needAuth, title: '图书详情' } },

  // ---------- 个人中心（嵌套路由，子页自动继承父路由的 meta） ----------
  {
    path: '/center',
    component: () => import('../views/Center.vue'),
    meta: { ...needAuth, title: '个人中心' },
    children: [
      { path: '', redirect: '/center/borrowed' },
      { path: 'borrowed', component: () => import('../views/center/Borrowed.vue'), meta: { title: '我的借阅' } },
      { path: 'profile', component: () => import('../views/center/Profile.vue'), meta: { title: '个人资料' } }
    ]
  },

  // ---------- 管理员专属区域 ----------
  { path: '/admin/books', component: () => import('../views/admin/BookManage.vue'), meta: { ...needAdmin, title: '图书管理' } },
  { path: '/admin/readers', component: () => import('../views/admin/Readers.vue'), meta: { ...needAdmin, title: '读者管理' } },
  { path: '/admin/stats', component: () => import('../views/admin/Stats.vue'), meta: { ...needAdmin, title: '统计面板' } },

  // ---------- 移动端读者页（Vant，题目"移动端场景"） ----------
  { path: '/m', redirect: '/m/books' },
  { path: '/m/books', component: () => import('../views/mobile/MBooks.vue'), meta: { ...needAuth, title: '图书检索（移动端）' } },
  { path: '/m/book/:id', component: () => import('../views/mobile/MBookDetail.vue'), meta: { ...needAuth, title: '图书详情（移动端）' } },

  // ---------- 404 兜底：通配符必须放最后 ----------
  { path: '/:pathMatch(.*)*', redirect: '/books' }
]

const router = createRouter({
  // hash 模式：地址带 #，静态托管（GitHub Pages）无需服务器改写路由
  history: createWebHashHistory(),
  routes
})

// 全局前置守卫：登录态与角色两级检查
router.beforeEach((to) => {
  const user = useUserStore()
  if (to.meta.requiresAuth && !user.isLogin) {
    // 记住被拦截地址：登录成功后回跳原页面（redirect 参数）
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && !user.isAdmin) {
    return '/books'          // 登录了但不是管理员：送回列表页
  }
})

// 切换页面时同步浏览器标签页标题（让 meta.title 真正生效）
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 图书借阅系统` : '图书借阅系统'
})

export default router
