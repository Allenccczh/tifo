import { create } from 'zustand'
import type { LoginResponse } from '@/types/user'

interface AuthState {
  token: string | null
  user: LoginResponse | null
  setAuth: (data: LoginResponse) => void
  logout: () => void
  isAuthenticated: () => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('admin_token'),
  user: JSON.parse(localStorage.getItem('admin_user') || 'null'),

  setAuth(data: LoginResponse) {
    // Gate on the admin capability (role set), with legacy userType fallback.
    const isAdmin = data.roles?.includes('admin') ?? data.userType === 9
    if (!isAdmin) throw new Error('非管理员账号，无法登录')
    localStorage.setItem('admin_token', data.token)
    localStorage.setItem('admin_user', JSON.stringify(data))
    set({ token: data.token, user: data })
  },

  logout() {
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    set({ token: null, user: null })
  },

  isAuthenticated() {
    return get().token !== null
  },
}))
