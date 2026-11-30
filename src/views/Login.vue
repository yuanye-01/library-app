<!-- ============================================================
  Login.vue —— F1 登录页（两种角色，一处入口）
  流程：表单校验（rules 红字拦截）→ Pinia 的 login action
  （内部 axios 问 json-server 对暗号）→ 对上了跳 /books；
  对不上 ElMessage 报"账号或密码错误"。
============================================================ -->
<template>
  <div class="login-page">
    <div class="login-card">
      <div class="logo">📖</div>
      <h2 class="title">图书借阅管理系统</h2>
      <p class="subtitle">Vue 3 · Element Plus · Pinia 综合实战</p>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="70px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="admin / reader" clearable size="large" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="123456" show-password size="large" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="login-btn" :loading="loading" @click="submit">登 录</el-button>
        </el-form-item>
      </el-form>
      <p class="tip">演示账号：admin / 123456（管理员）　reader / 123456（读者）</p>
      <p class="tip">
        还没有账号？<el-link type="primary" :underline="false" @click="$router.push('/register')">注册读者账号</el-link>
      </p>
    </div>
  </div>
</template>

<script>
import { useUserStore } from '../stores/user'
import { ElMessage } from 'element-plus'
import 'element-plus/es/components/message/style/css'

export default {
  name: 'LoginView',
  data() {
    return {
      loading: false,
      form: { username: '', password: '' },
      rules: {
        username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
      }
    }
  },
  methods: {
    submit() {
      this.$refs.formRef.validate(async (ok) => {
        if (!ok) return                 // 校验不过：红字提示，不发请求
        this.loading = true
        try {
          const success = await useUserStore().login(this.form.username, this.form.password)
          if (success) {
            ElMessage.success('登录成功')
            // 优先回跳守卫记下的原地址（如被拦截的 /admin/books），否则进列表
            this.$router.push(this.$route.query.redirect || '/books')
          } else {
            ElMessage.error('账号或密码错误')
          }
        } finally {
          this.loading = false
        }
      })
    }
  }
}
</script>

<style scoped>
/* 背景：浅色渐变 + 两团品牌色柔光，纯 CSS 不用图片 */
.login-page {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  overflow: hidden;
  background: linear-gradient(160deg, #eef3f8 0%, #e3edf5 100%);
}
.login-page::before,
.login-page::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.5;
}
.login-page::before {
  width: 400px;
  height: 400px;
  background: #2e86c1;
  top: -160px;
  left: -120px;
}
.login-page::after {
  width: 320px;
  height: 320px;
  background: #1a5276;
  bottom: -140px;
  right: -100px;
}

.login-card {
  position: relative;
  z-index: 1;
  width: 400px;
  padding: 36px 32px 24px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(8px);
  box-shadow: 0 12px 40px rgba(26, 82, 118, 0.18);
}
.logo { text-align: center; font-size: 40px; margin-bottom: 6px; }
.title { text-align: center; margin-bottom: 4px; color: var(--brand); letter-spacing: 1px; }
.subtitle {
  text-align: center;
  color: #8fa3b5;
  font-size: 12px;
  margin-bottom: 24px;
  letter-spacing: 1px;
}
.login-btn { width: 100%; }
.tip { color: #909399; font-size: 12px; text-align: center; margin: 6px 0 0; }
</style>
