<template>
  <div class="admin-shell admin-ui">
    <header class="admin-header">
      <div class="admin-header-inner">
        <RouterLink :to="{ name: 'adminPosts' }" class="admin-brand">
          <span class="brand-mark" aria-hidden="true">A</span>
          <span class="brand-name">Assaka 管理后台</span>
        </RouterLink>

        <nav class="admin-nav" aria-label="管理后台导航">
          <RouterLink :to="{ name: 'adminPosts' }" class="admin-nav-link">文章管理</RouterLink>
          <RouterLink :to="{ name: 'adminPostNew' }" class="admin-nav-link">写文章</RouterLink>
          <a href="/" target="_blank" rel="noopener" class="admin-nav-link">查看博客 <span aria-hidden="true">↗</span></a>
        </nav>

        <div class="admin-user">
          <span class="admin-user-name" title="当前登录账号">{{ adminSession.user?.username ?? '' }}</span>
          <button type="button" class="logout-button" :disabled="loggingOut" @click="logout">
            {{ loggingOut ? '正在退出…' : '退出登录' }}
          </button>
        </div>
      </div>
    </header>

    <main class="admin-main">
      <router-view :key="route.path"></router-view>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminLogout } from '@/api/admin/auth'
import { adminSession, clearAdminSession } from '@/admin/session'
import { adminHasUnsavedChanges } from '@/admin/ui-state'

const route = useRoute()
const router = useRouter()
const loggingOut = ref(false)

async function logout() {
  if (loggingOut.value) return
  if (
    adminHasUnsavedChanges.value &&
    !window.confirm('当前页面有尚未保存的修改，确定要退出登录吗？')
  ) {
    return
  }

  loggingOut.value = true
  try {
    await adminLogout()
  } catch {
    // 即使后端会话已过期，也清理本地状态并回到登录页。
  } finally {
    clearAdminSession()
    adminHasUnsavedChanges.value = false
    loggingOut.value = false
    await router.replace({ name: 'adminLogin' })
  }
}
</script>

<style scoped>
.admin-shell {
  min-height: 100vh;
  background: var(--admin-page-bg);
}

.admin-header {
  position: sticky;
  top: 0;
  z-index: 50;
  border-bottom: 1px solid var(--admin-border);
  background: color-mix(in srgb, var(--bg-color) 86%, transparent);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(14px) saturate(160%);
}

.admin-header-inner {
  display: flex;
  align-items: center;
  gap: 28px;
  max-width: 1400px;
  height: 64px;
  margin: 0 auto;
  padding: 0 24px;
}

.admin-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--text-color);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-decoration: none;
  white-space: nowrap;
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

.admin-nav {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px;
}

.admin-nav-link {
  padding: 7px 11px;
  border-radius: 8px;
  color: var(--admin-muted);
  font-size: 14px;
  text-decoration: none;
  transition: color 0.16s ease, background-color 0.16s ease;
}

.admin-nav-link:hover {
  color: var(--text-color);
  background: var(--admin-soft);
}

.admin-nav-link.router-link-exact-active {
  color: var(--text-color);
  background: var(--admin-soft);
  font-weight: 600;
}

.admin-user {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--admin-muted);
  font-size: 13px;
}

.admin-user-name {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.logout-button {
  padding: 6px 11px;
  border: 1px solid var(--admin-border);
  border-radius: 8px;
  background: transparent;
  color: var(--admin-muted);
  font-size: 13px;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease;
}

.logout-button:hover:not(:disabled) {
  color: var(--text-color);
  border-color: var(--admin-border-strong);
}

.logout-button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.admin-main {
  max-width: 1400px;
  margin: 0 auto;
  padding: 28px 24px 64px;
}

@media (max-width: 720px) {
  .admin-header-inner {
    flex-wrap: wrap;
    gap: 8px 14px;
    height: auto;
    padding: 10px 14px;
  }

  .admin-brand {
    margin-right: auto;
  }

  .brand-name {
    font-size: 14px;
  }

  .admin-nav {
    order: 3;
    flex-basis: 100%;
    overflow-x: auto;
  }

  .admin-user-name {
    display: none;
  }

  .admin-main {
    padding: 18px 14px 48px;
  }
}
</style>
