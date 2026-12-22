import axios from "axios";

export const http = axios.create({
  // 开发环境由 Vite 把 /api 代理到 NestJS，生产环境由 Nginx 同源代理
  baseURL: import.meta.env.VITE_API_BASE || "/api",
  timeout: 30000,
  // 管理后台用 HttpOnly Cookie 保持登录，跨端口开发时需要带上凭证
  withCredentials: true,
});

http.interceptors.response.use(
  (response) => {
    const res = response.data;
    if (res.code == 200) {
      return res.data;
    }else{
      console.error(res.message);
      return Promise.reject(res);
    }
  },
  (error) => {
    return Promise.reject(error);
  }
)
