<template>
  <main class="login-page admin-ui">
    <section class="login-card adm-panel">
      <RouterLink to="/" class="login-brand">
        <span class="brand-mark" aria-hidden="true">A</span>
        <span>Assaka の Blog</span>
      </RouterLink>

      <h1>登录管理后台</h1>
      <p class="subtitle">在这里撰写文章、保存草稿和发布内容。</p>

      <form class="login-form" novalidate @submit.prevent="submit">
        <div class="field">
          <label for="admin-username">用户名</label>
          <input
            id="admin-username"
            v-model.trim="username"
            class="adm-input"
            type="text"
            name="username"
            autocomplete="username"
            placeholder="管理员用户名"
            :disabled="submitting"
            autofocus
          />
        </div>

        <div class="field">
          <label for="admin-password">密码</label>
          <div class="password-wrap">
            <input
              id="admin-password"
              v-model="password"
              class="adm-input password-input"
              :type="showPassword ? 'text' : 'password'"
              name="password"
              autocomplete="current-password"
              placeholder="管理员密码"
              :disabled="submitting"
            />
            <button
              type="button"
              class="toggle-password"
              :disabled="submitting"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? '隐藏' : '显示' }}
            </button>
          </div>
        </div>

        <p v-if="error" class="adm-alert adm-alert-error login-error" role="alert">{{ error }}</p>

        <button type="submit" class="adm-btn adm-btn-primary submit-button" :disabled="submitting">
          {{ submitting ? '正在登录…' : '登录' }}
        </button>
      </form>

      <div class="login-footer">
        <RouterLink to="/">← 返回博客首页</RouterLink>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminLogin } from '@/api/admin/auth'
import { getApiErrorMessage } from '@/api/admin/errors'
import { setAdminUser } from '@/admin/session'

const route = useRoute()
const router = useRouter()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const error = ref('')

function safeRedirect(): string {
  const target = route.query.redirect
  if (typeof target === 'string' && (target === '/admin' || target.startsWith('/admin/'))) {
    return target
  }
  return '/admin'
}

async function submit() {
  if (submitting.value) return
  error.value = ''

  if (!username.value || !password.value) {
    error.value = '请输入用户名和密码'
    return
  }

  submitting.value = true
  try {
    const user = await adminLogin(username.value, password.value)
    setAdminUser(user)
    await router.replace(safeRedirect())
  } catch (e) {
    error.value = getApiErrorMessage(e, '登录失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.login-page {
  display: grid;
  place-items: center;
  min-height: 100vh;
  box-sizing: border-box;
  padding: 24px;
  background:
    radial-gradient(circle at 12% 15%, color-mix(in srgb, var(--color-primary) 22%, transparent), transparent 38%),
    radial-gradient(circle at 88% 85%, color-mix(in srgb, var(--color-primary) 14%, transparent), transparent 42%),
    var(--admin-page-bg);
}

.login-card {
  width: 100%;
  max-width: 420px;
  box-sizing: border-box;
  padding: 36px 34px 28px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.1);
}

.login-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 26px;
  color: var(--text-color);
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--color-primary);
  color: var(--admin-primary-ink);
  font-size: 15px;
  font-weight: 800;
}

h1 {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.subtitle {
  margin: 0 0 26px;
  color: var(--admin-muted);
  font-size: 14px;
  line-height: 1.6;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.field label {
  font-size: 13px;
  font-weight: 600;
}

.password-wrap {
  position: relative;
}

.password-input {
  padding-right: 58px;
}

.toggle-password {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
  padding: 5px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--admin-muted);
  font-size: 12px;
  cursor: pointer;
}

.toggle-password:hover {
  color: var(--text-color);
  background: var(--admin-soft);
}

.login-error {
  margin: 0;
}

.submit-button {
  width: 100%;
  padding: 11px 16px;
  font-size: 15px;
}

.login-footer {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--admin-border);
  text-align: center;
  font-size: 13px;
}

.login-footer a {
  color: var(--admin-muted);
  text-decoration: none;
}

.login-footer a:hover {
  color: var(--color-primary);
}

@media (max-width: 480px) {
  .login-card {
    padding: 28px 22px 22px;
  }
}
</style>
