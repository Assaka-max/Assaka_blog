import { http } from '../http'

export interface AdminUser {
  username: string
  expiresAt: string
}

export function adminLogin(username: string, password: string) {
  return http.post<AdminUser, AdminUser>('/admin/auth/login', { username, password })
}

export function adminLogout() {
  return http.post<{ success: boolean }, { success: boolean }>('/admin/auth/logout')
}

export function getAdminMe() {
  return http.get<AdminUser, AdminUser>('/admin/auth/me')
}
