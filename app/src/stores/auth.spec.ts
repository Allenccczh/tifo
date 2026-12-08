import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = new Map<string, string>()

const taroMock = {
  setStorageSync: vi.fn((key: string, value: string) => {
    storage.set(key, value)
  }),
  getStorageSync: vi.fn((key: string) => storage.get(key)),
  removeStorageSync: vi.fn((key: string) => {
    storage.delete(key)
  }),
}

vi.mock('@tarojs/taro', () => ({
  default: taroMock,
}))

const getProfile = vi.fn()
const setActiveRole = vi.fn()
vi.mock('@/services/auth.service', () => ({ getProfile, setActiveRole }))

describe('authStore guest mode', async () => {
  const { authStore } = await import('./auth')

  beforeEach(() => {
    storage.clear()
    taroMock.setStorageSync.mockClear()
    taroMock.getStorageSync.mockClear()
    taroMock.removeStorageSync.mockClear()
    authStore.getState().clearAuth()
    setActiveRole.mockReset()
  })

  it('activates a newly created role with a fresh token rather than changing only the view pointer', async () => {
    authStore.getState().setAuth({ userId: 7, token: 'unselected-token', userType: 0 })
    setActiveRole.mockResolvedValue({ token: 'player-token', userType: 1, activeRole: 'player', roles: ['player'] })
    await expect(authStore.getState().activateRole('player')).resolves.toBe(1)
    expect(setActiveRole).toHaveBeenCalledWith({ role: 'player' })
    expect(authStore.getState()).toMatchObject({ userId: 7, token: 'player-token', activeRole: 'player', userType: 1 })
  })

  it('does not apply a previous account role token after switching accounts', async () => {
    authStore.getState().setAuth({ userId: 7, token: 'old-token', userType: 1 })
    let finish!: (value: object) => void
    setActiveRole.mockReturnValue(new Promise(resolve => { finish = resolve }))
    const pending = authStore.getState().activateRole('team')
    await Promise.resolve()
    await Promise.resolve()
    authStore.getState().setAuth({ userId: 9, token: 'new-account-token', userType: 1 })
    finish({ token: 'old-team-token', userType: 2, activeRole: 'team', roles: ['team'] })
    await expect(pending).rejects.toThrow('登录状态已变化')
    expect(authStore.getState().token).toBe('new-account-token')
  })

  it('does not send a stale role activation after a session changes during module loading', async () => {
    authStore.getState().setAuth({ userId: 7, token: 'old-token', userType: 1 })
    const pending = authStore.getState().activateRole('team')
    authStore.getState().setAuth({ userId: 9, token: 'new-account-token', userType: 1 })
    await expect(pending).rejects.toThrow('登录状态已变化')
    expect(setActiveRole).not.toHaveBeenCalled()
  })

  it('keeps an avatar saved while an earlier profile refresh was in flight', async () => {
    authStore.getState().setAuth({ userId: 7, token: 'token', userType: 1 })
    let resolveProfile!: (value: object) => void
    getProfile.mockReturnValueOnce(new Promise(resolve => { resolveProfile = resolve }))

    const refresh = authStore.getState().refreshAuth()
    authStore.getState().setAuth({ avatarUrl: '/uploads/new-avatar.png' })
    resolveProfile({ userType: 1, roles: ['player'], avatarUrl: null })
    await refresh

    expect(authStore.getState()).toMatchObject({ avatarUrl: '/uploads/new-avatar.png', roles: ['player'] })
  })

  it('marks guest state and avoids persisting guest auth', () => {
    authStore.getState().setAuth({
      userType: 0,
      isGuest: true,
      token: null,
      userId: null,
    })

    const state = authStore.getState()

    expect(state.userType).toBe(0)
    expect(state.isGuest).toBe(true)
    expect(storage.size).toBe(0)
    expect(taroMock.removeStorageSync).toHaveBeenCalledWith('tifo_auth')
  })

  it('rehydrates logged-in users but never restores guest state', () => {
    storage.set('tifo_auth', JSON.stringify({
      token: 'token-123',
      userId: 7,
      userType: 0,
      nickname: 'guest',
    }))

    authStore.getState().rehydrate()

    const state = authStore.getState()

    expect(state.token).toBe('token-123')
    expect(state.userId).toBe(7)
    expect(state.userType).toBe(0)
    expect(state.isGuest).toBe(false)
  })

  it('persists authenticated non-guest users', () => {
    authStore.getState().setAuth({
      token: 'real-token',
      userId: 9,
      userType: 1,
      nickname: 'player',
    })

    expect(storage.get('tifo_auth')).toContain('real-token')
    expect(authStore.getState().isGuest).toBe(false)
  })

  it('migrates valid legacy auth storage once', () => {
    storage.set('cuji_auth', JSON.stringify({
      token: 'legacy-token',
      userId: 12,
      userType: 2,
      roles: ['team'],
      nickname: 'legacy',
    }))

    authStore.getState().rehydrate()

    expect(authStore.getState()).toMatchObject({
      token: 'legacy-token',
      userId: 12,
      userType: 2,
      roles: ['team'],
      nickname: 'legacy',
    })
    expect(storage.get('tifo_auth')).toContain('legacy-token')
    expect(storage.has('cuji_auth')).toBe(false)
  })

  it('does not rehydrate legacy auth after logout', () => {
    storage.set('tifo_auth', JSON.stringify({
      token: 'current-token',
      userId: 13,
      userType: 1,
    }))
    storage.set('cuji_auth', JSON.stringify({
      token: 'legacy-token',
      userId: 12,
      userType: 2,
    }))

    authStore.getState().rehydrate()
    expect(authStore.getState().token).toBe('current-token')
    authStore.getState().clearAuth()
    authStore.getState().rehydrate()

    expect(authStore.getState().token).toBeNull()
    expect(storage.has('tifo_auth')).toBe(false)
    expect(storage.has('cuji_auth')).toBe(false)
  })

  it('ignores malformed legacy auth storage', () => {
    storage.set('cuji_auth', '{not json')

    authStore.getState().rehydrate()

    expect(authStore.getState().token).toBeNull()
    expect(storage.has('tifo_auth')).toBe(false)
  })

  it('drops the legacy account verification field from persisted auth', async () => {
    storage.set('tifo_auth', JSON.stringify({
      token: 'token', userId: 7, userType: 1, roles: ['player'], isVerified: true,
    }))
    authStore.getState().rehydrate()
    expect(authStore.getState()).not.toHaveProperty('isVerified')
    getProfile.mockResolvedValue({ userType: 1, roles: ['player'], nickname: '球员' })
    await authStore.getState().refreshAuth()
    expect(authStore.getState()).toMatchObject({ token: 'token', nickname: '球员' })
    expect(JSON.parse(storage.get('tifo_auth')!)).not.toHaveProperty('isVerified')
    authStore.getState().clearAuth()
  })
})
