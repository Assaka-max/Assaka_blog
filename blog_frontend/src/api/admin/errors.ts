import axios from 'axios'

export function getApiErrorMessage(error: unknown, fallback = '操作失败，请稍后重试'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { msg?: string; message?: string } | undefined
    if (typeof data?.msg === 'string' && data.msg) return data.msg
    if (typeof data?.message === 'string' && data.message) return data.message
    if (error.code === 'ECONNABORTED') return '请求超时，请检查网络后重试'
    if (!error.response) return '无法连接服务器，请稍后重试'
    return error.message || fallback
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function isUnauthorizedError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401
}
