import { http } from '../http'

export interface AdminTag {
  id: number
  name: string
  slug: string
}

export interface AdminPostListItem {
  id: number
  title: string
  slug: string
  summary: string | null
  status: number
  viewCount: number
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  tags: AdminTag[]
}

export interface AdminPost extends AdminPostListItem {
  content: string
}

export interface AdminPostListResult {
  list: AdminPostListItem[]
  total: number
  page: number
  pageSize: number
}

export interface AdminPostPayload {
  title: string
  slug: string
  summary: string | null
  content: string
  status: 0 | 1
  tags: string[]
}

export interface AdminPostListQuery {
  page?: number
  pageSize?: number
  status?: 'draft' | 'published'
  q?: string
}

export function getAdminPosts(query: AdminPostListQuery = {}) {
  return http.get<AdminPostListResult, AdminPostListResult>('/admin/posts', { params: query })
}

export function getAdminPost(id: number | string) {
  return http.get<AdminPost, AdminPost>(`/admin/posts/${id}`)
}

export function createAdminPost(payload: AdminPostPayload) {
  return http.post<AdminPost, AdminPost>('/admin/posts', payload)
}

export function updateAdminPost(id: number | string, payload: AdminPostPayload) {
  return http.put<AdminPost, AdminPost>(`/admin/posts/${id}`, payload)
}

export function deleteAdminPost(id: number | string) {
  return http.delete<{ id: number }, { id: number }>(`/admin/posts/${id}`)
}
