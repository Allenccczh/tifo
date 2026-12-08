import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const storage = vi.hoisted(() => new Map<string, unknown>())

// Renders the REAL ProfilePage against the REAL profile-grid-config (unlike
// profile.spec.tsx, which stubs every role grid as []). This is the #151
// regression test: the 账户管理 grid entry must be visible AND navigate to the
// second-level page for player, team, AND admin — admin especially, since
// ADMIN_OTHER_GRID was previously empty and 常用功能 only renders when
// otherGrid.length > 0.

vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo: vi.fn(),
    redirectTo: vi.fn(),
    reLaunch: vi.fn(),
    showModal: vi.fn(),
    showToast: vi.fn(),
    getStorageSync: vi.fn((key: string) => storage.get(key)),
    setStorageSync: vi.fn((key: string, value: unknown) => storage.set(key, value)),
  },
  useDidShow: vi.fn(),
  useDidHide: vi.fn(),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Badge: (props: { children?: React.ReactNode; dot?: boolean; className?: string }) =>
    React.createElement('div', { className: props.className, 'data-dot': props.dot }, props.children),
  Button: (props: { children?: React.ReactNode }) =>
    React.createElement('button', null, props.children),
  Grid: Object.assign(
    (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
    {
      // Render the label text and forward onClick so the entry is both visible
      // and clickable (profile.tsx passes the label via the `text` prop).
      Item: (props: { text?: React.ReactNode; onClick?: () => void; children?: React.ReactNode }) =>
        React.createElement('div', { onClick: props.onClick }, props.text, props.children),
    },
  ),
}))

let authState = {
  token: 'tok',
  userId: 1,
  nickname: '测试',
  userType: 1,
  isGuest: false,
  clearAuth: vi.fn(),
  setAuth: vi.fn(),
}

vi.mock('zustand/react/shallow', () => ({ useShallow: (selector: unknown) => selector }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (state: object) => unknown) => selector(authState),
  authStore: { getState: () => ({ ...authState, roles: ['player', 'team', 'admin'], refreshAuth: vi.fn() }) },
}))
vi.mock('@/services/player.service', () => ({
  getMyPlayer: vi.fn().mockResolvedValue(null),
  submitPlayerForReview: vi.fn(),
  cancelPlayerReview: vi.fn(),
}))
vi.mock('@/services/team.service', () => ({
  getMyTeam: vi.fn().mockResolvedValue(null),
  submitTeamForReview: vi.fn(),
  cancelTeamReview: vi.fn(),
}))
vi.mock('@/services/team-member.service', () => ({
  getMembershipNotificationCounts: vi.fn().mockResolvedValue({ invitations: 0, joinRequests: 0 }),
}))
vi.mock('@/services/application.service', () => ({
  getApplicationsUnreadCount: vi.fn().mockResolvedValue({ count: 0 }),
}))
vi.mock('@/services/profile-view.service', () => ({
  getProfileViewsUnreadCount: vi.fn().mockResolvedValue({ count: 0 }),
}))
vi.mock('@/services/auth.service', () => ({ loginByWechat: vi.fn() }))
vi.mock('@/components/app-tabbar/app-tabbar', () => ({ default: () => null }))
vi.mock('@/components/brand-logo/brand-logo', () => ({ default: () => null }))
vi.mock('@/components/h5-login-form/H5LoginForm', () => ({ default: () => null }))
vi.mock('@/components/phone-login-form/PhoneLoginForm', () => ({ default: () => null }))
vi.mock('./profile-header', () => ({ default: () => null }))
vi.mock('./role-switch-popup', () => ({ default: () => null }))
vi.mock('./nickname-dialog', () => ({ default: () => null }))

describe('ProfilePage 账户管理 entry (#151, all roles)', async () => {
  const { default: ProfilePage } = await import('./profile')
  const Taro = (await import('@tarojs/taro')).default
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.stubEnv('TARO_ENV', 'weapp')
    vi.mocked(Taro.navigateTo).mockClear()
    storage.clear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    vi.unstubAllEnvs()
  })

  it.each([
    ['player', 1],
    ['team', 2],
    ['admin', 9],
  ])('renders 账户管理 in 常用功能 and navigates for %s', async (_role, userType) => {
    authState = { token: 'tok', userId: 1, nickname: '测试', userType, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    await act(async () => root.render(React.createElement(ProfilePage)))

    expect(container.textContent).toContain('常用功能')
    expect(container.textContent).toContain('账户管理')

    // The Grid.Item wrapper is the deepest div whose text is exactly the label
    // (the icon View inside it renders no text). Ancestors also match, so take
    // the last one in document order.
    const matches = Array.from(container.querySelectorAll('div')).filter(
      (el) => el.textContent === '账户管理',
    )
    const entry = matches[matches.length - 1] as HTMLElement
    expect(entry).toBeDefined()
    await act(async () => entry.click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/profile/account/account' })
  })

  it('opens editing from a rejected badge without exposing internal takedown status', async () => {
    const lifecycle = await import('@tarojs/taro')
    const service = await import('@/services/player.service')
    let show: (() => void) | undefined
    vi.mocked(lifecycle.useDidShow).mockImplementation((callback) => { show = callback })
    vi.mocked(service.getMyPlayer).mockResolvedValue({ auditStatus: 2, realName: '测试球员', rejectReason: '请完善资料' } as never)
    authState = { token: 'tok', userId: 1, nickname: '测试', userType: 1, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    try {
      await act(async () => root.render(React.createElement(ProfilePage)))
      await act(async () => { show?.() })
      const badge = Array.from(container.querySelectorAll('.profile-grid-status')).find((element) => element.textContent === '已驳回') as HTMLElement
      expect(badge).toBeDefined()
      expect(container.querySelectorAll('.profile-review-dot')).toHaveLength(1)
      expect(container.textContent).not.toContain('下架')
      await act(async () => badge.click())
      expect(container.querySelectorAll('.profile-review-dot')).toHaveLength(1)
      expect(Taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/profile/player/edit/onboarding/onboarding' })
      expect(service.submitPlayerForReview).not.toHaveBeenCalled()
      vi.mocked(service.getMyPlayer).mockResolvedValue({ auditStatus: 0, realName: '测试球员' } as never)
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-review-dot')).toBeNull()
    } finally {
      vi.mocked(lifecycle.useDidShow).mockReset()
    }
  })
  it.each([1, 2])('shows a persistent rejection dot only on the reviewed entry for role %i', async userType => {
    const lifecycle = await import('@tarojs/taro')
    const player = await import('@/services/player.service')
    const team = await import('@/services/team.service')
    const load = userType === 1 ? player.getMyPlayer : team.getMyTeam
    let show: (() => void) | undefined
    vi.mocked(lifecycle.useDidShow).mockImplementation(callback => { show = callback })
    authState = { token: 'tok', userId: 1, nickname: '测试', userType, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    const base = { realName: '球员', teamName: '球队', identityVerifiedAt: '2026-01-01' }
    try {
      vi.mocked(load).mockResolvedValue(null)
      await act(async () => root.render(React.createElement(ProfilePage)))
      for (const [auditStatus, rejectReason, expected] of [[2, '请完善资料', 1], [0, '', 0], [1, '', 0], [2, '', 0], [2, '   ', 0]] as const) {
        vi.mocked(load).mockResolvedValue({ ...base, auditStatus, rejectReason } as never)
        await act(async () => { show?.() })
        expect(container.querySelectorAll('.profile-review-dot')).toHaveLength(expected)
        if (expected) {
          const entry = container.querySelector('.profile-review-dot')!.parentElement as HTMLElement
          await act(async () => entry.click())
          expect(Taro.navigateTo).toHaveBeenCalledWith({ url: userType === 1 ? '/pages/profile/player/edit/onboarding/onboarding' : '/pages/profile/team/form/form' })
          expect(container.querySelectorAll('.profile-review-dot')).toHaveLength(1)
        }
      }
      vi.mocked(load).mockRejectedValue(new Error('load failed'))
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-review-dot')).toBeNull()
    } finally {
      vi.mocked(lifecycle.useDidShow).mockReset()
    }
  })
  it.each([1, 2, 9])('clears the status-card dot only after successful entry and keeps it cleared after reopening for role %i', async userType => {
    authState = { token: 'tok', userId: 1, nickname: '测试', userType, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    await act(async () => root.render(React.createElement(ProfilePage)))
    const dot = container.querySelector('.profile-card-dot')!
    expect(dot).toBeTruthy()
    await act(async () => (dot.parentElement as HTMLElement).click())
    expect(container.querySelector('.profile-card-dot')).toBeTruthy()
    expect(storage.has('tifo_status_card_seen_1')).toBe(false)
    const options = vi.mocked(Taro.navigateTo).mock.calls.at(-1)![0]
    expect(options.url).toBe('/pages/common/card/select/select')
    await act(async () => options.success?.({ errMsg: 'navigateTo:ok' }))
    expect(container.querySelector('.profile-card-dot')).toBeNull()
    expect(storage.get('tifo_status_card_seen_1')).toBe(true)
    await act(async () => root.unmount())
    root = createRoot(container)
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(container.querySelector('.profile-card-dot')).toBeNull()
    expect(container.querySelector('.profile-grid-icon--card')).toBeNull()
    expect(container.querySelector('.profile-grid-text--card')).toBeNull()
  })

  it('shares the seen state across roles while keeping accounts independent', async () => {
    storage.set('tifo_status_card_seen_1', true)
    authState = { token: 'tok', userId: 1, nickname: '测试', userType: 1, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(container.querySelector('.profile-card-dot')).toBeNull()
    authState.userType = 2
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(container.querySelector('.profile-card-dot')).toBeNull()
    authState.userId = 2
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(container.querySelectorAll('.profile-card-dot')).toHaveLength(1)
    authState.userId = 1
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(container.querySelector('.profile-card-dot')).toBeNull()
  })

  it('does not overwrite the current account state when an older navigation succeeds', async () => {
    authState = { token: 'tok', userId: 1, nickname: '测试', userType: 1, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => (container.querySelector('.profile-card-dot')!.parentElement as HTMLElement).click())
    const options = vi.mocked(Taro.navigateTo).mock.calls.at(-1)![0]
    storage.set('tifo_status_card_seen_2', true)
    authState.userId = 2
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => options.success?.({ errMsg: 'navigateTo:ok' }))
    expect(container.querySelector('.profile-card-dot')).toBeNull()
    expect(storage.get('tifo_status_card_seen_1')).toBe(true)
  })

  it('keeps certification dots until saved details and verified identity are separately available', async () => {
    const lifecycle = await import('@tarojs/taro')
    const service = await import('@/services/player.service')
    let show: (() => void) | undefined
    vi.mocked(lifecycle.useDidShow).mockImplementation(callback => { show = callback })
    authState = { token: 'tok', userId: 1, nickname: '测试', userType: 1, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    const created = { userId: 1, realName: '仅创建角色', gender: 1, nationality: '中国', birthDate: '2000-01-01', height: 170, weight: 65, preferredFoot: '右脚', hukouProvince: '', matchTypes: [], auditStatus: 0 }
    try {
      vi.mocked(service.getMyPlayer).mockResolvedValue(created as never)
      await act(async () => root.render(React.createElement(ProfilePage)))
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-onboarding-dot')).toBeTruthy()
      expect(container.querySelector('.profile-identity-verification-dot')).toBeTruthy()
      await act(async () => (container.querySelector('.profile-identity-verification-dot')!.parentElement as HTMLElement).click())
      expect(container.querySelector('.profile-identity-verification-dot')).toBeTruthy()
      vi.mocked(service.getMyPlayer).mockResolvedValue({ ...created, educationDetail: '足球训练', isVerified: true } as never)
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-onboarding-dot')).toBeNull()
      expect(container.querySelector('.profile-identity-verification-dot')).toBeTruthy()
      vi.mocked(service.getMyPlayer).mockResolvedValue({ ...created, identityVerifiedAt: '2026-11-17' } as never)
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-onboarding-dot')).toBeTruthy()
      expect(container.querySelector('.profile-identity-verification-dot')).toBeNull()
      storage.set('tifo_player_details_saved_1', true)
      vi.mocked(service.getMyPlayer).mockResolvedValue({ ...created, identityVerifiedAt: '2026-11-17' } as never)
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-onboarding-dot')).toBeNull()
      vi.mocked(service.getMyPlayer).mockResolvedValue({ ...created, educationDetail: '足球训练', auditStatus: 2, rejectReason: '请修改' } as never)
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-review-dot')).toBeTruthy()
      expect(container.querySelector('.profile-onboarding-dot')).toBeNull()
      vi.mocked(service.getMyPlayer).mockRejectedValue(new Error('资料读取失败'))
      await act(async () => { show?.() })
      expect(container.querySelector('.profile-onboarding-dot')).toBeNull()
      expect(container.querySelector('.profile-identity-verification-dot')).toBeNull()
    } finally { vi.mocked(lifecycle.useDidShow).mockReset() }
  })
})
