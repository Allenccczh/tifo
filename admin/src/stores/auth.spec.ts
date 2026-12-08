import { useAuthStore } from '@/stores/auth'
import type { LoginResponse } from '@/types/user'

const adminUser: LoginResponse = {
  token: 'jwt-admin-token',
  userId: 1,
  userType: 9,
  nickname: 'Admin',
  avatarUrl: null,
  phone: '13800000001',
}

const nonAdminUser: LoginResponse = {
  token: 'jwt-player-token',
  userId: 2,
  userType: 1,
  nickname: 'Player',
  avatarUrl: null,
  phone: '13800000002',
}

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.getState().logout()
    localStorage.clear()
  })

  it('starts with null token and user', () => {
    const state = useAuthStore.getState()
    expect(state.token).toBeNull()
    expect(state.user).toBeNull()
  })

  it('setAuth stores token and user for admin (userType=9)', () => {
    useAuthStore.getState().setAuth(adminUser)
    const state = useAuthStore.getState()
    expect(state.token).toBe('jwt-admin-token')
    expect(state.user).toEqual(adminUser)
  })

  it('setAuth persists to localStorage with admin_ prefix keys', () => {
    useAuthStore.getState().setAuth(adminUser)
    expect(localStorage.getItem('admin_token')).toBe('jwt-admin-token')
    expect(localStorage.getItem('admin_user')).toBeTruthy()
    // Must NOT use tifo_auth key
    expect(localStorage.getItem('tifo_auth')).toBeNull()
  })

  it('setAuth rejects non-admin user (userType !== 9)', () => {
    expect(() => useAuthStore.getState().setAuth(nonAdminUser)).toThrow()
    expect(useAuthStore.getState().token).toBeNull()
  })

  it('logout clears state and localStorage', () => {
    useAuthStore.getState().setAuth(adminUser)
    useAuthStore.getState().logout()
    expect(useAuthStore.getState().token).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
    expect(localStorage.getItem('admin_token')).toBeNull()
    expect(localStorage.getItem('admin_user')).toBeNull()
  })

  it('isAuthenticated returns true when token exists, false otherwise', () => {
    expect(useAuthStore.getState().isAuthenticated()).toBe(false)
    useAuthStore.getState().setAuth(adminUser)
    expect(useAuthStore.getState().isAuthenticated()).toBe(true)
  })
})
