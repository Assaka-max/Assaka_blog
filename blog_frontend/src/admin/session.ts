import { reactive, readonly } from 'vue'
import { getAdminMe, type AdminUser } from '@/api/admin/auth'

const state = reactive<{ user: AdminUser | null; checked: boolean }>({
  user: null,
  checked: false,
})

let pending: Promise<AdminUser | null> | null = null

export const adminSession = readonly(state)

/** 当前登录用户；尚未确认时返回 null */
export function getAdminUser(): AdminUser | null {
  return state.user
}

/** 首次进入管理页面时向后端确认 Cookie 是否有效，结果会缓存。 */
export async function ensureAdminSession(force = false): Promise<AdminUser | null> {
  if (state.checked && !force) return state.user
  if (pending) return pending

  pending = (async () => {
    try {
      state.user = await getAdminMe()
    } catch {
      state.user = null
    } finally {
      state.checked = true
      pending = null
    }
    return state.user
  })()
  return pending
}

export function setAdminUser(user: AdminUser): void {
  state.user = user
  state.checked = true
}

export function clearAdminSession(): void {
  state.user = null
  state.checked = true
}
