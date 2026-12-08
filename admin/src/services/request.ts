import axios from 'axios'
import { useAuthStore } from '@/stores/auth'

// baseURL is always '/api/v1': dev proxies it to localhost:3000 (vite.config.ts),
// prod serves the SPA same-origin via NestJS ServeStaticModule. No env indirection
// so the built bundle can't silently lose the prefix and 404 (issue #138).
const request = axios.create({
  baseURL: '/api/v1',
})

request.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

request.interceptors.response.use(
  (response) => {
    const { code, data, message } = response.data
    if (code === 0) return data
    return Promise.reject(new Error(message || 'Request failed'))
  },
  (error) => {
    if (error.response?.status === 401) useAuthStore.getState().logout()
    // #149: surface the server's reason (e.g. "账号已被停用，请联系客服") instead
    // of axios's generic "Request failed with status code NNN". The admin login
    // page renders e.message directly, and phone+password is its only login
    // path, so without this the operator sees a status code and no cause.
    const serverMessage = error.response?.data?.message
    if (serverMessage) error.message = serverMessage
    return Promise.reject(error)
  },
)

export default request
