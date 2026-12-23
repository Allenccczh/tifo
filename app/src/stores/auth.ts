import Taro from '@tarojs/taro'
import { createStore, useStore } from 'zustand'
import { UserType, USER_TYPE_TO_ROLE } from '@/types'
import type { Role } from '@/types'
import { advanceAuthSession, getAuthSessionEpoch } from './auth-session'
import { readStorageWithLegacy } from '@/utils/storage'
import { getServerUrl, onServerConfigResolved } from '@/utils/server-config'

const STORAGE_KEY = 'tifo_auth'
const LEGACY_STORAGE_KEY = 'cuji_auth'
const AUTH_ORIGIN_KEY = 'tifo_auth_origin'

export interface AuthState {
  token: string | null
  userId: number | null
  userType: number
  roles: Role[]
  activeRole: Role | null
  isGuest: boolean
  nickname: string | null
  phone: string | null
  avatarUrl: string | null
}

interface AuthActions {
  setAuth: (data: Partial<AuthState>) => void
  clearAuth: () => void
  rehydrate: () => void
  refreshAuth: () => Promise<void>
  activateRole: (role: Role) => Promise<number>
}

const initialState: AuthState = {
  token: null,
  userId: null,
  userType: 0,
  roles: [],
  activeRole: null,
  isGuest: false,
  nickname: null,
  phone: null,
  avatarUrl: null,
}

type PersistedAuth = Pick<AuthState, 'token' | 'userId' | 'userType' | 'roles' | 'nickname' | 'phone' | 'avatarUrl'>

const roles: Role[] = ['player', 'team', 'agent', 'admin']

function toPersistedAuth(state: AuthState): PersistedAuth {
  return {
    token: state.token,
    userId: state.userId,
    userType: state.userType,
    roles: state.roles,
    nickname: state.nickname,
    phone: state.phone,
    avatarUrl: state.avatarUrl,
  }
}

function parsePersistedAuth(raw: unknown): PersistedAuth | undefined {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.token !== 'string' || !data.token) return undefined
    return {
      token: data.token,
      userId: typeof data.userId === 'number' && Number.isFinite(data.userId) ? data.userId : null,
      userType: typeof data.userType === 'number' && Number.isFinite(data.userType) ? data.userType : UserType.Unselected,
      roles: Array.isArray(data.roles) ? data.roles.filter((role): role is Role => roles.includes(role)) : [],
      nickname: typeof data.nickname === 'string' ? data.nickname : null,
      phone: typeof data.phone === 'string' ? data.phone : null,
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : null,
    }
  } catch {
    return undefined
  }
}

function sessionChanged(before: AuthState, after: AuthState) {
  return before.token !== after.token || before.userId !== after.userId || before.isGuest !== after.isGuest || before.activeRole !== after.activeRole
}

export const authStore = createStore<AuthState & AuthActions>()((set, get) => ({
  ...initialState,

  setAuth: (data) => {
    const before = get()
    set((state) => {
      const nextUserType = data.userType ?? state.userType
      const nextRoles = data.roles ?? state.roles
      const nextActiveRole =
        data.activeRole ?? USER_TYPE_TO_ROLE[nextUserType] ?? null
      return {
        ...state,
        ...data,
        userType: nextUserType,
        roles: nextRoles,
        activeRole: nextActiveRole,
      }
    })

    const state = get()
    if (sessionChanged(before, state)) advanceAuthSession()

    try {
      if (state.token && !state.isGuest) {
        Taro.setStorageSync(STORAGE_KEY, JSON.stringify(toPersistedAuth(state)))
        const serverUrl = getServerUrl()
        if (serverUrl) Taro.setStorageSync(AUTH_ORIGIN_KEY, serverUrl)
      } else {
        Taro.removeStorageSync(STORAGE_KEY)
        Taro.removeStorageSync(AUTH_ORIGIN_KEY)
      }
    } catch (_e) {
      // storage write failure is non-critical
    }
  },

  clearAuth: () => {
    const before = get()
    set(initialState)
    if (sessionChanged(before, initialState)) advanceAuthSession()
    try {
      Taro.removeStorageSync(STORAGE_KEY)
      Taro.removeStorageSync(LEGACY_STORAGE_KEY)
      Taro.removeStorageSync(AUTH_ORIGIN_KEY)
    } catch (_e) {
      // ignore
    }
  },

  activateRole: async (role) => {
    const epoch = getAuthSessionEpoch()
    const assertCurrentSession = () => {
      if (epoch !== getAuthSessionEpoch()) throw new Error('登录状态已变化，请重新选择身份')
    }
    const { setActiveRole } = await import('@/services/auth.service')
    assertCurrentSession()
    const result = await setActiveRole({ role })
    assertCurrentSession()
    get().setAuth(result)
    return result.userType
  },

  refreshAuth: async () => {
    const { token, isGuest, avatarUrl } = get()
    if (!token || isGuest) return
    const epoch = getAuthSessionEpoch()
    try {
      const { getProfile } = await import('@/services/auth.service')
      const user = await getProfile()
      if (epoch !== getAuthSessionEpoch()) return
      const current = get()
      current.setAuth({
        userType: user.userType,
        activeRole: user.activeRole,
        roles: user.roles ?? [],
        nickname: user.nickname ?? null,
        // An in-flight profile read can predate a successful avatar upload.
        ...(current.avatarUrl === avatarUrl && { avatarUrl: user.avatarUrl ?? null }),
      })
    } catch (_e) {
      // refresh failure is non-critical; keep existing state
    }
  },

  rehydrate: () => {
    const data = readStorageWithLegacy(STORAGE_KEY, LEGACY_STORAGE_KEY, parsePersistedAuth, JSON.stringify)
    if (!data) return

    const before = get()
    set({
      ...data,
      activeRole: USER_TYPE_TO_ROLE[data.userType] ?? null,
      isGuest: false,
    })
    if (sessionChanged(before, get())) advanceAuthSession()
  },
}))

export function useAuthStore(): AuthState & AuthActions
export function useAuthStore<T>(selector: (s: AuthState & AuthActions) => T): T
export function useAuthStore<T>(
  selector?: (s: AuthState & AuthActions) => T,
): (AuthState & AuthActions) | T {
  const select = (selector ?? ((s) => s)) as (s: AuthState & AuthActions) => T
  return useStore(authStore, select)
}

function readAuthOrigin(): string {
  try {
    const raw = typeof Taro.getStorageSync === 'function' ? Taro.getStorageSync(AUTH_ORIGIN_KEY) : ''
    return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : ''
  } catch {
    return ''
  }
}

onServerConfigResolved((config, defaultServerUrl) => {
  if (!config.serverUrl) return
  const savedOrigin = readAuthOrigin()
  const effectiveOrigin = savedOrigin || defaultServerUrl
  const state = authStore.getState()
  const hasSignedInSession = Boolean(state.token && !state.isGuest)

  if (effectiveOrigin && effectiveOrigin !== config.serverUrl) {
    if (hasSignedInSession || savedOrigin) {
      state.clearAuth()
      if (hasSignedInSession && typeof Taro.reLaunch === 'function') {
        Taro.reLaunch({ url: '/pages/profile/profile' })
      }
    }
    return
  }

  if (hasSignedInSession && !savedOrigin) {
    try {
      if (typeof Taro.setStorageSync === 'function') {
        Taro.setStorageSync(AUTH_ORIGIN_KEY, config.serverUrl)
      }
    } catch {
      // ignore
    }
  }
})
