import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { LoginResponse, Role, TeamProfile, User } from '@/types'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PRODUCT_VERSION } from '@/generated/version'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const hoisted = vi.hoisted(() => ({
  // profile.tsx binds the WeChat login handler to Button.onGetPhoneNumber, which
  // the NutUI mock below would otherwise drop; capture it so tests can invoke it.
  onGetPhoneNumber: { current: undefined as ((e: unknown) => unknown) | undefined },
  onChooseAvatar: { current: undefined as ((e: unknown) => unknown) | undefined },
  onDidShow: { current: undefined as (() => Promise<void>) | undefined },
  onDidHide: { current: undefined as (() => void) | undefined },
  onRoleSwitch: { current: undefined as (() => void) | undefined },
  onSwitchSuccess: { current: undefined as ((userType: number) => void) | undefined },
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo: vi.fn(),
    redirectTo: vi.fn(),
    reLaunch: vi.fn(),
    showModal: vi.fn(),
    showToast: vi.fn(),
    showLoading: vi.fn(),
    hideLoading: vi.fn(),
    chooseMedia: vi.fn(),
    getImageInfo: vi.fn(),
    compressImage: vi.fn(),
    login: vi.fn().mockResolvedValue({ code: 'wx-code' }),
  },
  useDidShow: vi.fn((callback: () => Promise<void>) => { hoisted.onDidShow.current = callback }),
  useDidHide: vi.fn((callback: () => void) => { hoisted.onDidHide.current = callback }),
}))

vi.mock('@tarojs/components', () => ({
  Canvas: 'canvas', ScrollView: 'div', View: 'view', Text: 'text', Input: 'input', Image: 'image',
  Button: (props: { children?: React.ReactNode; openType?: string; onClick?: () => void; onChooseAvatar?: (e: unknown) => unknown }) => {
    if (props.onChooseAvatar) hoisted.onChooseAvatar.current = props.onChooseAvatar
    return React.createElement('button', { onClick: props.onClick, 'data-open-type': props.openType }, props.children)
  },
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Badge: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('div', { className: props.className }, props.children),
  Popup: (props: { visible: boolean; children?: React.ReactNode }) =>
    props.visible ? React.createElement('div', null, props.children) : null,
  Button: (props: {
    children?: React.ReactNode
    onClick?: () => void
    onGetPhoneNumber?: (e: unknown) => unknown
    openType?: string
  }) => {
    if (props.onGetPhoneNumber) hoisted.onGetPhoneNumber.current = props.onGetPhoneNumber
    return React.createElement('button', { onClick: props.onClick, 'data-open-type': props.openType }, props.children)
  },
  Checkbox: (props: { checked: boolean; onChange: (checked: boolean) => void; label: string }) =>
    React.createElement('label', null,
      React.createElement('input', { type: 'checkbox', checked: props.checked, onChange: (event: React.ChangeEvent<HTMLInputElement>) => props.onChange(event.target.checked) }),
      props.label),
  Input: (props: { type: string; placeholder: string; value: string; onChange: (value: string) => void }) =>
    React.createElement('input', { type: props.type, placeholder: props.placeholder, value: props.value, onInput: (event: React.FormEvent<HTMLInputElement>) => props.onChange(event.currentTarget.value) }),
  Grid: Object.assign(
    (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
    { Item: (props: { children?: React.ReactNode; text?: React.ReactNode; onClick?: () => void }) => React.createElement('div', { onClick: props.onClick }, props.children, props.text) },
  ),
  CellGroup: (props: { children?: React.ReactNode }) =>
    React.createElement('div', null, props.children),
  Cell: (props: { title?: React.ReactNode; description?: React.ReactNode; onClick?: () => void }) =>
    React.createElement('div', { onClick: props.onClick }, props.title, props.description),
}))

let authState = {
  userId: 1, roles: [] as Role[], token: null as string | null,
  nickname: null as string | null,
  userType: 0,
  isGuest: true,
  clearAuth: vi.fn(),
  setAuth: vi.fn(),
}

const refreshAuth = vi.fn().mockResolvedValue(undefined)

vi.mock('zustand/react/shallow', () => ({ useShallow: (selector: unknown) => selector }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (state: object) => unknown) => selector(authState),
  authStore: { getState: () => ({ ...authState, refreshAuth }) },
}))
vi.mock('@/services/player.service', () => ({
  getMyPlayer: vi.fn(),
  submitPlayerForReview: vi.fn(),
  cancelPlayerReview: vi.fn(),
}))
vi.mock('@/services/team.service', () => ({ getMyTeam: vi.fn(), submitTeamForReview: vi.fn(), cancelTeamReview: vi.fn() }))
vi.mock('@/services/agent.service', () => ({ getMyAgent: vi.fn(), cancelAgentReview: vi.fn() }))
vi.mock('@/services/team-member.service', () => ({
  getMembershipNotificationCounts: vi.fn().mockResolvedValue({ invitations: 0, joinRequests: 0 }),
}))
vi.mock('@/services/application.service', () => ({
  getApplicationsUnreadCount: vi.fn().mockResolvedValue({ count: 0 }),
}))
vi.mock('@/services/profile-view.service', () => ({
  getProfileViewsUnreadCount: vi.fn().mockResolvedValue({ count: 0 }),
}))
vi.mock('@/services/auth.service', () => ({ loginByWechat: vi.fn(), loginByPhone: vi.fn(), updateProfile: vi.fn() }))
vi.mock('@/services/file.service', () => ({ uploadFile: vi.fn() }))
vi.mock('@/utils/canvas', () => ({ getCanvasNode: vi.fn(), getCardImagePath: vi.fn() }))
vi.mock('@/components/app-tabbar/app-tabbar', () => ({ default: () => null }))
vi.mock('@/components/brand-logo/brand-logo', () => ({ default: () => null }))
vi.mock('./profile-header', () => ({
  default: (props: { onRoleSwitch: () => void; isVerified: boolean }) => {
    hoisted.onRoleSwitch.current = props.onRoleSwitch
    return React.createElement('div', { 'data-avatar-verified': props.isVerified })
  },
}))
vi.mock('./role-switch-popup', () => ({
  default: (props: { visible: boolean; onClose: () => void; onSwitchSuccess?: (userType: number) => void }) => {
    hoisted.onSwitchSuccess.current = props.onSwitchSuccess
    return props.visible ? React.createElement('button', { onClick: props.onClose, 'data-testid': 'role-popup' }, 'role picker') : null
  },
}))
vi.mock('./nickname-dialog', () => ({ default: () => null }))
vi.mock('./profile-grid-config', () => ({
  PLAYER_MAIN_GRID: [],
  PLAYER_OTHER_GRID: [{ key: 'views', label: '谁看过我', icon: () => null, action: 'navigate' }],
  TEAM_MAIN_GRID: [{ key: 'edit-team', label: '编辑球队', icon: () => null, action: 'navigate', url: '/pages/profile/team/form/form' }],
  TEAM_OTHER_GRID: [{ key: 'views', label: '谁看过我', icon: () => null, action: 'navigate' }],
  AGENT_MAIN_GRID: [],
  AGENT_OTHER_GRID: [],
  ADMIN_MAIN_GRID: [],
  ADMIN_OTHER_GRID: [],
  ACCOUNT_SECTION: [
    {
      key: 'password',
      title: '更新密码',
      description: '通过微信手机号验证后设置',
      url: '/pages/profile/account/password/password',
      weappOnly: true,
    },
    {
      key: 'delete',
      title: '注销账户',
      description: '永久删除账户及个人信息',
      url: '/pages/profile/account/account-delete/account-delete',
      danger: true,
    },
  ],
}))

describe('ProfilePage login options', async () => {
  const { default: ProfilePage } = await import('./profile')
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    vi.unstubAllEnvs()
  })

  it('hides the mini-program password form until requested', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(ProfilePage)))

    expect(container.textContent).toContain('手机号一键登录')
    expect(container.textContent).toContain('使用账号密码登录')
    expect(container.textContent).toContain(`版本 ${PRODUCT_VERSION}`)
    expect(container.querySelector('input[type="password"]')).toBeNull()

    const toggle = container.querySelector('.profile-password-login__toggle') as HTMLElement
    await act(async () => toggle.click())

    expect(container.querySelector('input[type="password"]')).not.toBeNull()
  })

  it('keeps the H5 password form visible', async () => {
    vi.stubEnv('TARO_ENV', 'h5')
    await act(async () => root.render(React.createElement(ProfilePage)))

    expect(container.querySelector('input[type="password"]')).not.toBeNull()
    expect(container.textContent).not.toContain('使用账号密码登录')
  })
})

describe('ProfilePage WeChat runtime login transition', async () => {
  const { default: ProfilePage } = await import('./profile')
  const Taro = (await import('@tarojs/taro')).default
  const nativeRequire = createRequire(import.meta.url)
  const runtimeDir = path.dirname(nativeRequire.resolve('@tarojs/runtime/package.json'))
  const runtimeSource = readFileSync(path.join(runtimeDir, 'dist/runtime.esm.js'), 'utf8')
  for (const flag of new Set(runtimeSource.match(/ENABLE_[A-Z_]+/g))) vi.stubGlobal(flag, false)
  const runtime = nativeRequire('@tarojs/runtime')
  // Load the shipped renderer as CommonJS: its ESM entry uses an extensionless
  // react-reconciler/constants import that Node cannot resolve directly.
  const rendererFile = nativeRequire.resolve('@tarojs/react')
  const ts = nativeRequire('typescript')
  const { Module } = nativeRequire('node:module')
  const rendererModule = new Module(rendererFile)
  rendererModule.filename = rendererFile
  rendererModule.paths = Module._nodeModulePaths(path.dirname(rendererFile))
  rendererModule._compile(ts.transpileModule(readFileSync(rendererFile, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true },
  }).outputText, rendererFile)
  const renderer = rendererModule.exports

  it.each([0, 1, 2, 9])('replaces the guest tree on login as role %s and keeps footer links working', (userType) => {
    vi.stubEnv('TARO_ENV', 'weapp')
    authState = { userId: 1, roles: [] as Role[], token: null, nickname: null, userType: 0, isGuest: true, clearAuth: vi.fn(), setAuth: vi.fn() }
    const container = runtime.document.createElement('view')
    try {
      renderer.render(React.createElement(ProfilePage), container)
      const guestRoot = container.firstChild
      authState = { ...authState, token: 'token', isGuest: false, userType }
      expect(() => renderer.render(React.createElement(ProfilePage), container)).not.toThrow()
      expect(container.firstChild).not.toBe(guestRoot)
      const findLink = (node: any): any => node.className === 'profile-footer__link'
        ? node : Array.from(node.childNodes ?? []).map(findLink).find(Boolean)
      const link = findLink(container)
      expect(link).toBeTruthy()
      link.dispatchEvent(new runtime.TaroEvent('tap'))
      expect(Taro.navigateTo).toHaveBeenLastCalledWith({ url: '/pages/common/about/about' })
      authState = { ...authState, token: null, isGuest: true }
      expect(() => renderer.render(React.createElement(ProfilePage), container)).not.toThrow()
      expect(container.firstChild.className).toContain('profile-guest-only')
    } finally {
      renderer.unmountComponentAtNode(container)
      authState = { userId: 1, roles: [] as Role[], token: null, nickname: null, userType: 0, isGuest: true, clearAuth: vi.fn(), setAuth: vi.fn() }
      vi.unstubAllEnvs()
    }
  })
})

describe('ProfilePage explicit agreement consent', async () => {
  const { default: ProfilePage } = await import('./profile')
  const Taro = (await import('@tarojs/taro')).default
  const authService = await import('@/services/auth.service')
  const fileService = await import('@/services/file.service')
  const loginResponse = { token: 'token', userId: 1, userType: 0, roles: [] }
  let container: HTMLDivElement
  let root: Root
  const checkbox = () => container.querySelector('input[type="checkbox"]') as HTMLInputElement
  const button = (label: string) => Array.from(container.querySelectorAll('button')).find((element) =>
    (element.querySelector('.profile-avatar-setup__label') ?? element).textContent === label)!

  beforeEach(() => {
    authState = { userId: 1, roles: [] as Role[], token: null, nickname: null, userType: 0, isGuest: true, clearAuth: vi.fn(), setAuth: vi.fn() }
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    vi.unstubAllEnvs()
  })

  const completeWechatPhoneLogin = async (response: LoginResponse) => {
    vi.stubEnv('TARO_ENV', 'weapp')
    authState.setAuth.mockImplementation((session) => { Object.assign(authState, session) })
    vi.mocked(authService.loginByWechat).mockResolvedValueOnce(response)
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => checkbox().click())
    await act(async () => hoisted.onGetPhoneNumber.current?.({ detail: { errMsg: 'ok', code: 'phone-code' } }))
  }

  const mockAlbumOriginal = (path: string, width: number, height: number, type = 'jpeg') => {
    vi.mocked(Taro.chooseMedia).mockReset().mockResolvedValueOnce({
      tempFiles: [{ tempFilePath: path, size: 2000, duration: 0, height: 0, width: 0, thumbTempFilePath: '', fileType: 'image' }],
      type: 'image', errMsg: 'chooseMedia:ok',
    })
    vi.mocked(Taro.getImageInfo).mockReset().mockResolvedValueOnce({
      width, height, path, orientation: 'up', type, errMsg: 'getImageInfo:ok',
    })
  }

  it('offers an optional avatar after phone authorization before asking for a role', async () => {
    await completeWechatPhoneLogin(loginResponse)
    expect(button('使用微信头像').getAttribute('data-open-type')).toBe('chooseAvatar')
    expect(container.querySelector('[data-testid="role-popup"]')).toBeNull()

    await act(async () => button('暂不设置').click())

    expect(button('使用微信头像')).toBeUndefined()
    expect(container.querySelector('[data-testid="role-popup"]')).not.toBeNull()
    expect(authState.token).toBe('token')
  })

  it('leaves an existing avatar in place and continues with role selection', async () => {
    await completeWechatPhoneLogin({ ...loginResponse, avatarUrl: '/uploads/existing.png' })

    expect(button('使用微信头像')).toBeUndefined()
    expect(container.querySelector('[data-testid="role-popup"]')).not.toBeNull()
    expect(fileService.uploadFile).not.toHaveBeenCalled()
  })

  it('allows retrying a failed avatar upload while keeping the account signed in', async () => {
    await completeWechatPhoneLogin(loginResponse)
    const uploaded = '/uploads/selected.png'
    vi.mocked(fileService.uploadFile).mockRejectedValueOnce(new Error('upload failed')).mockResolvedValueOnce(uploaded)
    vi.mocked(authService.updateProfile).mockResolvedValueOnce({ avatarUrl: uploaded } as User)
    const choose = () => act(async () => { await hoisted.onChooseAvatar.current?.({ detail: { avatarUrl: 'wxfile://avatar.png' } }) })

    await choose()
    expect(Taro.showToast).toHaveBeenCalledWith({ title: '头像保存失败，请重试', icon: 'none' })
    expect(button('使用微信头像')).toBeDefined()
    expect(authState.token).toBe('token')

    await choose()
    expect(fileService.uploadFile).toHaveBeenLastCalledWith('wxfile://avatar.png', 'avatar')
    expect(authService.updateProfile).toHaveBeenCalledWith({ avatarUrl: uploaded })
    expect(authState.setAuth).toHaveBeenLastCalledWith({ avatarUrl: uploaded })
    expect(button('使用微信头像')).toBeUndefined()
    expect(container.querySelector('[data-testid="role-popup"]')).not.toBeNull()
  })

  it.each([
    [1024, 768, undefined],
    [1800, 1200, { compressedWidth: 1024 }],
    [1200, 1800, { compressedHeight: 1024 }],
  ] as const)('uploads a %i × %i album original at the requested size', async (width, height, dimensions) => {
    await completeWechatPhoneLogin(loginResponse)
    const path = 'wxfile://original.jpg'
    const resizedPath = 'wxfile://resized.jpg'
    const uploaded = '/uploads/album.jpg'
    mockAlbumOriginal(path, width, height)
    vi.mocked(Taro.compressImage).mockReset().mockResolvedValueOnce({
      tempFilePath: resizedPath, errMsg: 'compressImage:ok',
    })
    vi.mocked(fileService.uploadFile).mockResolvedValueOnce(uploaded)
    vi.mocked(authService.updateProfile).mockResolvedValueOnce({ avatarUrl: uploaded } as User)

    await act(async () => button('从相册上传').click())

    expect(Taro.chooseMedia).toHaveBeenCalledWith({ count: 1, mediaType: ['image'], sizeType: ['original'], sourceType: ['album'] })
    expect(Taro.getImageInfo).toHaveBeenCalledWith({ src: path })
    if (dimensions) {
      expect(Taro.compressImage).toHaveBeenCalledWith({ src: path, quality: 90, ...dimensions })
    } else {
      expect(Taro.compressImage).not.toHaveBeenCalled()
    }
    expect(fileService.uploadFile).toHaveBeenLastCalledWith(dimensions ? resizedPath : path, 'avatar')
    expect(authState.setAuth).toHaveBeenLastCalledWith({ avatarUrl: uploaded })
    expect(button('从相册上传')).toBeUndefined()
  })

  it.each(['png', 'jpeg'])('resizes a large %s with the page canvas when needed', async (type) => {
    await completeWechatPhoneLogin(loginResponse)
    const { getCanvasNode, getCardImagePath } = await import('@/utils/canvas')
    const path = `wxfile://original.${type}`
    const output = 'wxfile://canvas.png'
    const uploaded = '/uploads/album.png'
    const image = { width: 2048, height: 1536, onload: () => {}, set src(_value: string) { this.onload() } }
    const drawImage = vi.fn()
    const canvas = { width: 0, height: 0, createImage: () => image, getContext: () => ({ drawImage }) }
    mockAlbumOriginal(path, 2048, 1536, type)
    vi.mocked(Taro.compressImage).mockReset().mockRejectedValueOnce(new Error('unsupported image'))
    vi.mocked(getCanvasNode).mockResolvedValueOnce(canvas)
    vi.mocked(getCardImagePath).mockResolvedValueOnce(output)
    vi.mocked(fileService.uploadFile).mockResolvedValueOnce(uploaded)
    vi.mocked(authService.updateProfile).mockResolvedValueOnce({ avatarUrl: uploaded } as User)

    await act(async () => button('从相册上传').click())

    expect(Taro.compressImage).toHaveBeenCalledTimes(type === 'jpeg' ? 1 : 0)
    expect(canvas).toMatchObject({ width: 1024, height: 768 })
    expect(drawImage).toHaveBeenCalledWith(image, 0, 0, 1024, 768)
    expect(fileService.uploadFile).toHaveBeenLastCalledWith(output, 'avatar')
    expect(authState.setAuth).toHaveBeenLastCalledWith({ avatarUrl: uploaded })
  })

  it('requires consent before WeChat authorization and checks the phone callback again', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(checkbox().checked).toBe(false)
    expect(button('手机号一键登录').getAttribute('data-open-type')).toBeNull()
    await act(async () => button('手机号一键登录').click())
    await act(async () => hoisted.onGetPhoneNumber.current?.({ detail: { errMsg: 'ok', code: 'phone-code' } }))
    expect(Taro.showToast).toHaveBeenCalledWith({ title: '请先阅读并同意用户协议和隐私政策', icon: 'none' })
    expect(Taro.login).not.toHaveBeenCalled()
    expect(authService.loginByWechat).not.toHaveBeenCalled()

    await act(async () => checkbox().click())
    expect(button('手机号一键登录').getAttribute('data-open-type')).toBe('getPhoneNumber|agreePrivacyAuthorization')
    await act(async () => checkbox().click())
    expect(button('手机号一键登录').getAttribute('data-open-type')).toBeNull()
    await act(async () => hoisted.onGetPhoneNumber.current?.({ detail: { errMsg: 'ok', code: 'phone-code' } }))
    expect(Taro.login).not.toHaveBeenCalled()

    await act(async () => checkbox().click())
    vi.mocked(authService.loginByWechat).mockResolvedValue(loginResponse)
    await act(async () => hoisted.onGetPhoneNumber.current?.({ detail: { errMsg: 'ok', code: 'phone-code' } }))
    expect(authService.loginByWechat).toHaveBeenCalledWith('wx-code', 'phone-code')
    expect(authState.setAuth).toHaveBeenCalledWith(expect.objectContaining({ token: 'token' }))
    expect(checkbox().checked).toBe(false)
  })

  it('opens both agreements without changing consent and starts unchecked on remount', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(ProfilePage)))
    const links = container.querySelectorAll<HTMLElement>('.profile-agreement__link')
    await act(async () => links[0].click())
    expect(Taro.navigateTo).toHaveBeenLastCalledWith({ url: '/pages/common/terms/terms' })
    expect(checkbox().checked).toBe(false)
    await act(async () => links[1].click())
    expect(Taro.navigateTo).toHaveBeenLastCalledWith({ url: '/pages/common/privacy/privacy' })
    expect(checkbox().checked).toBe(false)

    await act(async () => checkbox().click())
    await act(async () => links[1].click())
    await act(async () => hoisted.onDidShow.current?.())
    expect(checkbox().checked).toBe(true)
    await act(async () => root.render(null))
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(checkbox().checked).toBe(false)
  })

  it.each(['h5', 'weapp'])('guards the real %s password form and permits retry after consent', async (platform) => {
    vi.stubEnv('TARO_ENV', platform)
    await act(async () => root.render(React.createElement(ProfilePage)))
    if (platform === 'weapp') {
      await act(async () => checkbox().click())
      await act(async () => (container.querySelector('.profile-password-login__toggle') as HTMLElement).click())
      expect(checkbox().checked).toBe(true)
      await act(async () => checkbox().click())
    }
    for (const [selector, value] of [['input[type="tel"]', '13800138000'], ['input[type="password"]', 'secret123']]) {
      const input = container.querySelector(selector) as HTMLInputElement
      await act(async () => {
        input.value = value
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    await act(async () => button('登录 / 注册').click())
    expect(authService.loginByPhone).not.toHaveBeenCalled()
    expect(authState.setAuth).not.toHaveBeenCalled()

    await act(async () => checkbox().click())
    vi.mocked(authService.loginByPhone).mockRejectedValueOnce(new Error('登录失败'))
    await act(async () => button('登录 / 注册').click())
    expect(checkbox().checked).toBe(true)
    expect(Taro.showToast).toHaveBeenLastCalledWith({ title: '登录失败', icon: 'none' })
    vi.mocked(authService.loginByPhone).mockResolvedValueOnce(loginResponse)
    await act(async () => button('登录 / 注册').click())
    expect(authService.loginByPhone).toHaveBeenLastCalledWith('13800138000', 'secret123')
    expect(authState.setAuth).toHaveBeenCalledWith(expect.objectContaining({ token: 'token' }))
    expect(checkbox().checked).toBe(false)
  })
})

describe('ProfilePage account section moved to second-level page (#151)', async () => {
  const { default: ProfilePage } = await import('./profile')
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    authState = {
      userId: 1, roles: [] as Role[], token: 'tok',
      nickname: '测试球员',
      userType: 1,
      isGuest: false,
      clearAuth: vi.fn(),
      setAuth: vi.fn(),
    }
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    vi.unstubAllEnvs()
    authState = {
      userId: 1, roles: [] as Role[], token: null,
      nickname: null,
      userType: 0,
      isGuest: true,
      clearAuth: vi.fn(),
      setAuth: vi.fn(),
    }
  })

  // The flat 账户管理 CellGroup was removed; its items now live on the
  // /pages/profile/account/account second-level page (see account.spec.tsx).
  it('no longer renders the flat account entries inline', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(ProfilePage)))

    expect(container.textContent).not.toContain('更新密码')
    expect(container.textContent).not.toContain('注销账户')
  })
})

describe('ProfilePage WeChat login errors (#149)', async () => {
  const { default: ProfilePage } = await import('./profile')
  const Taro = (await import('@tarojs/taro')).default
  const authService = await import('@/services/auth.service')
  let container: HTMLDivElement
  let root: Root

  beforeEach(async () => {
    authState = {
      userId: 1, roles: [] as Role[], token: null,
      nickname: null,
      userType: 0,
      isGuest: true,
      clearAuth: vi.fn(),
      setAuth: vi.fn(),
    }
    vi.mocked(Taro.showToast).mockClear()
    hoisted.onGetPhoneNumber.current = undefined
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(ProfilePage)))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    vi.unstubAllEnvs()
  })

  it('shows the server reason when the account is disabled', async () => {
    await act(async () => (container.querySelector('input[type="checkbox"]') as HTMLInputElement).click())
    vi.mocked(authService.loginByWechat).mockRejectedValue(
      new Error('账号已被停用，请联系客服'),
    )

    await act(async () =>
      hoisted.onGetPhoneNumber.current?.({ detail: { errMsg: 'ok', code: 'phone-code' } }),
    )

    expect(Taro.showToast).toHaveBeenCalledWith({
      title: '账号已被停用，请联系客服',
      icon: 'none',
    })
    expect(authState.setAuth).not.toHaveBeenCalled()
  })

  it('falls back to the generic hint when the error carries no message', async () => {
    await act(async () => (container.querySelector('input[type="checkbox"]') as HTMLInputElement).click())
    vi.mocked(authService.loginByWechat).mockRejectedValue({ errMsg: 'request:fail' })

    await act(async () =>
      hoisted.onGetPhoneNumber.current?.({ detail: { errMsg: 'ok', code: 'phone-code' } }),
    )

    expect(Taro.showToast).toHaveBeenCalledWith({
      title: '微信登录失败，请使用手机号密码登录',
      icon: 'none',
    })
  })
})

describe('ProfilePage team audit status', async () => {
  const { default: ProfilePage } = await import('./profile')
  const teamService = await import('@/services/team.service')
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    authState = {
      userId: 1, roles: [] as Role[], token: 'tok',
      nickname: '测试球队',
      userType: 2,
      isGuest: false,
      clearAuth: vi.fn(),
      setAuth: vi.fn(),
    }
    hoisted.onDidShow.current = undefined
    hoisted.onSwitchSuccess.current = undefined
    vi.mocked(teamService.getMyTeam).mockReset()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    authState = {
      userId: 1, roles: [] as Role[], token: null,
      nickname: null,
      userType: 0,
      isGuest: true,
      clearAuth: vi.fn(),
      setAuth: vi.fn(),
    }
  })

  it.each([
    [0, '审核中', 'pending'],
    [1, '已认证', 'approved'],
    [2, '已驳回', 'danger'],
  ])('renders auditStatus %i as %s', async (auditStatus, label, cls) => {
    vi.mocked(teamService.getMyTeam).mockResolvedValue({ auditStatus, teamName: '测试球队', rejectReason: auditStatus === 2 ? '请完善资料' : undefined } as TeamProfile)
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => {
      hoisted.onDidShow.current?.()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.textContent).toContain('球队管理')
    expect(container.textContent).toContain(label)
    expect(container.querySelector(`.profile-grid-status--${cls}`)).not.toBeNull()
    expect(container.querySelectorAll('.profile-review-dot')).toHaveLength(auditStatus === 2 ? 1 : 0)
    expect(container.querySelector('.profile-grid-status')?.parentElement?.textContent).toBe(`编辑球队${label}`)
    expect(container.querySelector('.profile-audit-badge')).toBeNull()
  })

  it('cancels from the status below edit-team and resubmits without opening the editor', async () => {
    const taro = (await import('@tarojs/taro')).default
    const playerService = await import('@/services/player.service')
    vi.mocked(taro.showModal).mockClear()
    vi.mocked(taro.navigateTo).mockClear()
    vi.mocked(teamService.cancelTeamReview).mockClear()
    vi.mocked(teamService.submitTeamForReview).mockClear()
    vi.mocked(playerService.cancelPlayerReview).mockClear()
    vi.mocked(teamService.getMyTeam)
      .mockResolvedValueOnce({ auditStatus: 0, teamName: '测试球队' } as TeamProfile)
      .mockResolvedValueOnce({ auditStatus: 2, teamName: '测试球队' } as TeamProfile)
      .mockResolvedValue({ auditStatus: 0, teamName: '测试球队' } as TeamProfile)
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    await act(async () => { (container.querySelector('.profile-grid-status') as HTMLElement).click() })
    expect(taro.navigateTo).not.toHaveBeenCalled()
    const modal = vi.mocked(taro.showModal).mock.calls.at(-1)![0]
    await act(async () => { await modal.success?.({ confirm: false, cancel: true, errMsg: '' }) })
    expect(teamService.cancelTeamReview).not.toHaveBeenCalled()
    await act(async () => { await modal.success?.({ confirm: true, cancel: false, errMsg: '' }) })
    expect(teamService.cancelTeamReview).toHaveBeenCalledOnce()
    expect(playerService.cancelPlayerReview).not.toHaveBeenCalled()
    expect(container.querySelector('.profile-grid-status')?.textContent).toBe('提交审核')
    await act(async () => { (container.querySelector('.profile-grid-status') as HTMLElement).click() })
    expect(teamService.submitTeamForReview).toHaveBeenCalledOnce()
    expect(container.querySelector('.profile-grid-status')?.textContent).toBe('审核中')
  })

  it('opens the team editor from its rejection status', async () => {
    const taro = (await import('@tarojs/taro')).default
    vi.mocked(taro.navigateTo).mockClear()
    vi.mocked(teamService.getMyTeam).mockResolvedValue({ auditStatus: 2, teamName: '测试球队', rejectReason: '请完善资料' } as TeamProfile)
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    await act(async () => { (container.querySelector('.profile-grid-status') as HTMLElement).click() })
    expect(taro.navigateTo).toHaveBeenCalledOnce()
    expect(taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/profile/team/form/form' })
  })

  it('does not show a fake status when the team profile cannot be loaded', async () => {
    vi.mocked(teamService.getMyTeam).mockRejectedValue(new Error('load failed'))
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => {
      hoisted.onDidShow.current?.()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.textContent).toContain('球队管理')
    expect(container.querySelector('.profile-audit-badge')).toBeNull()
    expect(container.querySelector('.profile-grid-status')).toBeNull()
  })

  it('refreshes the team profile after switching to the team role', async () => {
    vi.mocked(teamService.getMyTeam).mockResolvedValue({ auditStatus: 0, teamName: '测试球队' } as TeamProfile)
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => {
      hoisted.onSwitchSuccess.current?.(2)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(teamService.getMyTeam).toHaveBeenCalledOnce()
  })
})

describe('ProfilePage avatar verification', async () => {
  const { default: ProfilePage } = await import('./profile')
  const { getMyAgent } = await import('@/services/agent.service')
  const { getMyTeam } = await import('@/services/team.service')

  it('uses the current identity and ignores stale agent refresh results', async () => {
    const previous = authState
    const container = document.createElement('div')
    const root = createRoot(container)
    const agent = {
      id: 3, name: '测试经纪', subjectType: 'individual' as const,
      locationProvince: '浙江省', locationCity: '杭州市', resources: [], galleryUrls: [], auditStatus: 1,
    }
    let resolveStale = () => {}
    vi.mocked(getMyAgent)
      .mockResolvedValueOnce({ ...agent, isVerified: true })
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveStale = () => resolve({ ...agent, isVerified: true })
      }))
      .mockResolvedValueOnce({ ...agent, isVerified: false })
    vi.mocked(getMyTeam).mockResolvedValueOnce({ teamName: '测试球队', auditStatus: 1, isVerified: true } as TeamProfile)
    const verified = () => container.firstElementChild?.querySelector('[data-avatar-verified]')?.getAttribute('data-avatar-verified')

    try {
      authState = { ...previous, token: 'agent-token', userType: 3, roles: ['agent', 'team'], isGuest: false }
      await act(async () => root.render(React.createElement(ProfilePage)))
      expect(verified()).toBe('false')
      await act(async () => { await hoisted.onDidShow.current?.() })
      expect(verified()).toBe('true')
      await act(async () => {
        void hoisted.onDidShow.current?.()
        await hoisted.onDidShow.current?.()
      })
      expect(verified()).toBe('false')
      await act(async () => resolveStale())
      expect(verified()).toBe('false')

      authState = { ...authState, token: 'team-token', userType: 2 }
      await act(async () => root.render(React.createElement(ProfilePage)))
      await act(async () => hoisted.onSwitchSuccess.current?.(2))
      expect(verified()).toBe('true')
    } finally {
      await act(async () => root.unmount())
      authState = previous
    }
  })
})

describe('ProfilePage visitor badge identity switching', async () => {
  const { default: ProfilePage } = await import('./profile')
  const { getProfileViewsUnreadCount } = await import('@/services/profile-view.service')
  let container: HTMLDivElement
  let root: Root

  beforeEach(async () => {
    authState = { userId: 1, roles: [] as Role[], token: 'player-token', nickname: '双身份用户', userType: 1, isGuest: false, clearAuth: vi.fn(), setAuth: vi.fn() }
    vi.mocked(getProfileViewsUnreadCount).mockReset()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => root.render(React.createElement(ProfilePage)))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    authState = { ...authState, token: null, userType: 0, isGuest: true }
    vi.mocked(getProfileViewsUnreadCount).mockReset().mockResolvedValue({ count: 0 })
  })

  const badge = () => container.querySelector('.profile-grid-icon__badge')?.textContent

  it('clears the previous count immediately and refreshes it after switching identity', async () => {
    vi.mocked(getProfileViewsUnreadCount).mockResolvedValueOnce({ count: 2 })
    await act(async () => { hoisted.onDidShow.current?.() })
    expect(badge()).toBe('2')

    let finish!: (value: { count: number }) => void
    vi.mocked(getProfileViewsUnreadCount).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    authState = { ...authState, token: 'team-token', userType: 2 }
    await act(async () => {
      root.render(React.createElement(ProfilePage))
      hoisted.onSwitchSuccess.current?.(2)
    })
    expect(badge()).toBeUndefined()
    await act(async () => finish({ count: 5 }))
    expect(badge()).toBe('5')
    expect(getProfileViewsUnreadCount).toHaveBeenCalledTimes(2)
  })

  it('ignores an old identity response that arrives after the new count', async () => {
    let finishOld!: (value: { count: number }) => void
    vi.mocked(getProfileViewsUnreadCount)
      .mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve }))
      .mockResolvedValueOnce({ count: 5 })
    await act(async () => { hoisted.onDidShow.current?.() })
    authState = { ...authState, token: 'team-token', userType: 2 }
    await act(async () => {
      root.render(React.createElement(ProfilePage))
      hoisted.onSwitchSuccess.current?.(2)
    })
    expect(badge()).toBe('5')
    await act(async () => finishOld({ count: 2 }))
    expect(badge()).toBe('5')
  })
})

describe('ProfilePage role creation prompt', async () => {
  const { default: ProfilePage } = await import('./profile')
  const authService = await import('@/services/auth.service')
  let container: HTMLDivElement
  let root: Root
  const popup = () => container.querySelector('[data-testid="role-popup"]')

  beforeEach(() => {
    authState = {
      token: 'tok', userId: 1, roles: [], nickname: '测试', userType: 0, isGuest: false,
      clearAuth: vi.fn(),
      setAuth: vi.fn((data) => { authState = { ...authState, ...data } }),
    }
    refreshAuth.mockReset().mockResolvedValue(undefined)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
    vi.unstubAllEnvs()
  })

  it('prompts again on return, but stays closed during the same visit', async () => {
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    expect(popup()).not.toBeNull()
    await act(async () => { (popup() as HTMLElement).click() })
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(popup()).toBeNull()
    await act(async () => { hoisted.onDidHide.current?.(); await hoisted.onDidShow.current?.() })
    expect(popup()).not.toBeNull()
  })

  it.each<Role[]>([['player'], ['team'], ['admin'], ['player', 'team']])('does not prompt an account with roles %j', async (...roles) => {
    authState.roles = roles
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    expect(popup()).toBeNull()
  })

  it('uses refreshed roles after creating a role', async () => {
    refreshAuth.mockImplementation(async () => { authState = { ...authState, roles: ['team'], userType: 2 } })
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    expect(popup()).toBeNull()
  })

  it.each([false, true])('keeps the manual picker state after a late refresh (closed=%s)', async (close) => {
    authState.roles = ['team']
    let finish!: () => void
    refreshAuth.mockReturnValue(new Promise<void>((resolve) => { finish = resolve }))
    await act(async () => root.render(React.createElement(ProfilePage)))
    let pending: Promise<void> | undefined
    await act(async () => { pending = hoisted.onDidShow.current?.() })
    await act(async () => { hoisted.onRoleSwitch.current?.() })
    expect(popup()).not.toBeNull()
    if (close) await act(async () => { (popup() as HTMLElement).click() })
    await act(async () => { finish(); await pending })
    expect(!!popup()).toBe(!close)
  })

  it('prompts from the cached account when refresh leaves it unchanged', async () => {
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    expect(popup()).not.toBeNull()
  })

  it.each(['hidden', 'logged out', 'different account', 'different token'])('ignores refresh after the page is %s', async (change) => {
    let finish!: () => void
    refreshAuth.mockReturnValue(new Promise<void>((resolve) => { finish = resolve }))
    await act(async () => root.render(React.createElement(ProfilePage)))
    let pending: Promise<void> | undefined
    await act(async () => { pending = hoisted.onDidShow.current?.() })
    await act(async () => {
      if (change === 'hidden') hoisted.onDidHide.current?.()
      else if (change === 'logged out') authState = { ...authState, token: null }
      else if (change === 'different account') authState = { ...authState, userId: 2 }
      else authState = { ...authState, token: 'new-token' }
      finish()
      await pending
    })
    expect(popup()).toBeNull()
  })

  it.each([false, true])('does not prompt an unauthenticated account (guest=%s)', async (isGuest) => {
    authState = { ...authState, token: isGuest ? 'guest' : null, isGuest }
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => { await hoisted.onDidShow.current?.() })
    expect(popup()).toBeNull()
  })

  it.each(['weapp', 'h5'])('requires consent and prompts a roleless account after %s login', async (env) => {
    vi.stubEnv('TARO_ENV', env)
    authState.token = null
    const response: LoginResponse = { token: 'logged-in', userId: 1, userType: 0, roles: [] }
    vi.mocked(authService.loginByWechat).mockResolvedValue(response)
    vi.mocked(authService.loginByPhone).mockResolvedValue(response)
    await act(async () => root.render(React.createElement(ProfilePage)))
    await act(async () => (container.querySelector('input[type="checkbox"]') as HTMLInputElement).click())
    if (env === 'weapp') {
      await act(async () => hoisted.onGetPhoneNumber.current?.({ detail: { code: 'phone-code', errMsg: 'ok' } }))
    } else {
      for (const [selector, value] of [['input[type="tel"]', '13800138000'], ['input[type="password"]', 'secret123']]) {
        const input = container.querySelector(selector) as HTMLInputElement
        await act(async () => {
          input.value = value
          input.dispatchEvent(new Event('input', { bubbles: true }))
        })
      }
      await act(async () => (container.querySelector('button') as HTMLButtonElement).click())
    }
    await act(async () => root.render(React.createElement(ProfilePage)))
    expect(authState.token).toBe('logged-in')
    if (env === 'weapp') {
      const skipAvatar = Array.from(container.querySelectorAll('button')).find((element) => element.textContent === '暂不设置')!
      await act(async () => skipAvatar.click())
    }
    expect(popup()).not.toBeNull()
  })

})
