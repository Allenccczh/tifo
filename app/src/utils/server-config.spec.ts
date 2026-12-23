import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.fn()
const connectSocketMock = vi.fn()
const reLaunchMock = vi.fn()
const storage = new Map<string, unknown>()

vi.mock('@tarojs/taro', () => ({
  default: {
    request: requestMock,
    connectSocket: connectSocketMock,
    reLaunch: reLaunchMock,
    setStorageSync: vi.fn((key: string, value: unknown) => storage.set(key, value)),
    getStorageSync: vi.fn((key: string) => storage.get(key)),
    removeStorageSync: vi.fn((key: string) => storage.delete(key)),
  },
}))

vi.mock('@/generated/version', () => ({
  APP_VERSION: '1.20261223.1430.0',
  BUILD_TIME: '2026-12-23T06:30:00.000Z',
  PRODUCT_VERSION: '2.0.8',
}))

describe('server-config runtime version routing', async () => {
  const {
    ensureServerConfig,
    getAdminUrl,
    getApiBaseUrl,
    getServerUrl,
    getWsBaseUrl,
    isServerConfigReady,
    resetServerConfigForTest,
  } = await import('./server-config')
  const { authStore } = await import('@/stores/auth')
  const { get, resolveFileUrl, toServerRelativeFileUrl } = await import('./request')
  const { chatSocket } = await import('./chat-socket')

  beforeEach(() => {
    resetServerConfigForTest()
    requestMock.mockReset()
    connectSocketMock.mockReset()
    reLaunchMock.mockReset()
    storage.clear()
    authStore.getState().clearAuth()
    vi.stubEnv('TARO_ENV', 'weapp')
    vi.stubEnv('TARO_APP_SERVER_URL', 'https://cuji-dev.cloud')
    vi.stubEnv('TARO_APP_SERVER_API_PATH', 'https://cuji-dev.cloud/api/v1')
    vi.stubEnv('TARO_APP_SERVER_WS_URL', 'wss://cuji-dev.cloud')
    vi.stubEnv('TARO_APP_ADMIN_URL', 'https://cuji-dev.cloud/admin')
    vi.stubEnv('TARO_APP_CLIENT_CONFIG_URL', 'https://cuji-dev.cloud/client-config')
    vi.stubEnv('TARO_APP_ALLOWED_SERVER_URLS', 'https://cuji-dev.cloud,https://dev.cuji-dev.cloud')
  })

  afterEach(() => {
    resetServerConfigForTest()
    vi.unstubAllEnvs()
  })

  it('skips remote fetch when client config URL is not set or in H5 mode', async () => {
    vi.stubEnv('TARO_APP_CLIENT_CONFIG_URL', '')
    expect(isServerConfigReady()).toBe(true)
    const cfg = await ensureServerConfig()
    expect(cfg.source).toBe('default')
    expect(cfg.serverUrl).toBe('https://cuji-dev.cloud')
    expect(requestMock).not.toHaveBeenCalled()

    resetServerConfigForTest()
    vi.stubEnv('TARO_APP_CLIENT_CONFIG_URL', 'https://cuji-dev.cloud/client-config')
    vi.stubEnv('TARO_ENV', 'h5')
    expect(isServerConfigReady()).toBe(true)
    const h5Cfg = await ensureServerConfig()
    expect(h5Cfg.source).toBe('default')
    expect(requestMock).not.toHaveBeenCalled()
  })

  it('switches API, file URLs, admin URL, and WebSocket to test server from version config', async () => {
    requestMock
      .mockResolvedValueOnce({
        statusCode: 200,
        data: { serverUrl: 'https://dev.cuji-dev.cloud/' },
      })
      .mockResolvedValueOnce({
        statusCode: 200,
        data: { code: 0, message: 'ok', data: { items: [] } },
      })

    expect(isServerConfigReady()).toBe(false)
    await get('/players')

    expect(requestMock).toHaveBeenCalledTimes(2)
    expect(requestMock.mock.calls[0][0].url).toMatch(
      /^https:\/\/cuji-dev\.cloud\/client-config\/config-2\.0\.8\.json\?_=\d+$/,
    )
    expect(requestMock.mock.calls[1][0].url).toBe('https://dev.cuji-dev.cloud/api/v1/players')
    expect(getServerUrl()).toBe('https://dev.cuji-dev.cloud')
    expect(getApiBaseUrl()).toBe('https://dev.cuji-dev.cloud/api/v1')
    expect(getWsBaseUrl()).toBe('wss://dev.cuji-dev.cloud')
    expect(getAdminUrl()).toBe('https://dev.cuji-dev.cloud/admin')
    expect(resolveFileUrl('/uploads/a.png')).toBe('https://dev.cuji-dev.cloud/uploads/a.png')
    expect(toServerRelativeFileUrl('https://dev.cuji-dev.cloud/uploads/a.png')).toBe('/uploads/a.png')
  })

  it('deduplicates concurrent startup fetches and parses string JSON responses', async () => {
    requestMock.mockResolvedValueOnce({
      statusCode: 200,
      data: JSON.stringify({ serverUrl: 'https://dev.cuji-dev.cloud', apiPath: '/api/v1' }),
    })

    const [a, b] = await Promise.all([ensureServerConfig(), ensureServerConfig()])
    expect(requestMock).toHaveBeenCalledTimes(1)
    expect(a.serverUrl).toBe('https://dev.cuji-dev.cloud')
    expect(b.serverUrl).toBe('https://dev.cuji-dev.cloud')
  })

  it('falls back to production default on 404, network error, or disallowed origin', async () => {
    requestMock.mockResolvedValueOnce({ statusCode: 404, data: 'Not Found' })
    expect((await ensureServerConfig()).serverUrl).toBe('https://cuji-dev.cloud')

    resetServerConfigForTest()
    requestMock.mockRejectedValueOnce(new Error('timeout'))
    expect((await ensureServerConfig()).serverUrl).toBe('https://cuji-dev.cloud')

    resetServerConfigForTest()
    requestMock.mockResolvedValueOnce({
      statusCode: 200,
      data: { serverUrl: 'https://evil.example.com' },
    })
    const cfg = await ensureServerConfig()
    expect(cfg.source).toBe('default')
    expect(cfg.serverUrl).toBe('https://cuji-dev.cloud')
  })

  it('waits for server config before opening chat WebSocket', async () => {
    let resolveConfig!: (res: { statusCode: number; data: unknown }) => void
    requestMock.mockReturnValueOnce(new Promise((resolve) => { resolveConfig = resolve }))
    connectSocketMock.mockResolvedValueOnce({
      close: vi.fn(),
      send: vi.fn(),
      onOpen: vi.fn(),
      onMessage: vi.fn(),
      onClose: vi.fn(),
      onError: vi.fn(),
    })

    // Seed an existing test-server session so switching to test keeps the token
    storage.set('tifo_auth_origin', 'https://dev.cuji-dev.cloud')
    authStore.setState({ token: 'test-jwt', userId: 9, isGuest: false })

    const unsubscribe = chatSocket.subscribe(vi.fn())
    expect(connectSocketMock).not.toHaveBeenCalled()

    resolveConfig({ statusCode: 200, data: { serverUrl: 'https://dev.cuji-dev.cloud' } })
    await ensureServerConfig()
    await Promise.resolve()

    expect(connectSocketMock).toHaveBeenCalledWith({
      url: 'wss://dev.cuji-dev.cloud/ws/chat?token=test-jwt&protocol=2&agent=1',
    })
    unsubscribe()
  })

  it('clears auth and relaunches to profile when switching between prod and test servers', async () => {
    // Case 1: existing prod token (no saved origin yet), remote routes to test server
    authStore.setState({ token: 'prod-jwt', userId: 1, isGuest: false })
    requestMock.mockResolvedValueOnce({
      statusCode: 200,
      data: { serverUrl: 'https://dev.cuji-dev.cloud' },
    })

    await ensureServerConfig()

    expect(authStore.getState().token).toBeNull()
    expect(reLaunchMock).toHaveBeenCalledWith({ url: '/pages/profile/profile' })

    // Case 2: test token saved, config later switches back to prod
    resetServerConfigForTest()
    reLaunchMock.mockReset()
    storage.set('tifo_auth_origin', 'https://dev.cuji-dev.cloud')
    authStore.setState({ token: 'test-jwt', userId: 2, isGuest: false })
    requestMock.mockResolvedValueOnce({
      statusCode: 200,
      data: { serverUrl: 'https://cuji-dev.cloud' },
    })

    await ensureServerConfig()

    expect(authStore.getState().token).toBeNull()
    expect(reLaunchMock).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
  })

  it('preserves existing prod session when upgrading and config points to prod', async () => {
    authStore.setState({ token: 'prod-jwt', userId: 1, isGuest: false })
    requestMock.mockResolvedValueOnce({
      statusCode: 200,
      data: { serverUrl: 'https://cuji-dev.cloud' },
    })

    await ensureServerConfig()

    expect(authStore.getState().token).toBe('prod-jwt')
    expect(storage.get('tifo_auth_origin')).toBe('https://cuji-dev.cloud')
    expect(reLaunchMock).not.toHaveBeenCalled()
  })
})
