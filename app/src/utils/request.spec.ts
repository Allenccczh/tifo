import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.fn()
const uploadFileMock = vi.fn()
const reLaunchMock = vi.fn()
const storage = new Map<string, unknown>()

vi.stubEnv('TARO_APP_SERVER_URL', 'http://server.example')

vi.mock('@tarojs/taro', () => ({
  default: {
    request: requestMock,
    uploadFile: uploadFileMock,
    reLaunch: reLaunchMock,
    setStorageSync: vi.fn((key: string, value: unknown) => storage.set(key, value)),
    getStorageSync: vi.fn((key: string) => storage.get(key)),
    removeStorageSync: vi.fn((key: string) => storage.delete(key)),
  },
}))

describe('request module', async () => {
  const { authStore } = await import('@/stores/auth')
  const { loginByWechat, recordActivity } = await import('@/services/auth.service')
  const { get, post, put, del, upload, resolveFileUrl, toServerRelativeFileUrl } = await import('./request')
  const { captureReferralEntryCleanup, getPendingReferrer, rememberReferralEntry } = await import('./referral')
  const { chatSocket } = await import('./chat-socket')
  const { unreadStore } = await import('@/stores/unread')

  beforeEach(() => {
    requestMock.mockReset()
    uploadFileMock.mockReset()
    reLaunchMock.mockReset()
    storage.clear()
    authStore.getState().clearAuth()
  })

  afterEach(() => vi.unstubAllEnvs())

  // --- resolveFileUrl ---

  describe('resolveFileUrl', () => {
    it('returns empty string for falsy input', () => {
      expect(resolveFileUrl(null)).toBe('')
      expect(resolveFileUrl(undefined)).toBe('')
      expect(resolveFileUrl('')).toBe('')
    })

    it('returns absolute URLs unchanged', () => {
      expect(resolveFileUrl('https://cdn.example.com/pic.jpg')).toBe('https://cdn.example.com/pic.jpg')
    })

    it('keeps relative paths on the H5 proxy origin', () => {
      vi.stubEnv('TARO_ENV', 'h5')

      expect(resolveFileUrl('/uploads/avatar.jpg')).toBe('/uploads/avatar.jpg')
    })

    it('prepends server origin for Mini Program relative paths', () => {
      vi.stubEnv('TARO_ENV', 'weapp')

      expect(resolveFileUrl('/uploads/avatar.jpg')).toBe('http://server.example/uploads/avatar.jpg')
    })
  })

  describe('toServerRelativeFileUrl', () => {
    it('strips the configured server origin from uploaded file URLs', () => {
      expect(toServerRelativeFileUrl('http://server.example/uploads/avatar.jpg')).toBe('/uploads/avatar.jpg')
    })

    it('keeps relative and external URLs unchanged', () => {
      expect(toServerRelativeFileUrl('/uploads/avatar.jpg')).toBe('/uploads/avatar.jpg')
      expect(toServerRelativeFileUrl('https://cdn.example.com/avatar.jpg')).toBe('https://cdn.example.com/avatar.jpg')
    })
  })

  // --- URL construction ---

  describe('URL construction', () => {
    it('prepends BASE_URL for relative paths', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 0, data: { id: 1 }, message: 'ok' },
      })

      await get('/users')

      expect(requestMock).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('/users'),
          method: 'GET',
        }),
      )
      // The URL should have base URL prepended, not start with just /users
      const calledUrl = requestMock.mock.calls[0][0].url
      expect(calledUrl).not.toBe('/users')
    })

    it('passes absolute URLs through unchanged', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 0, data: null, message: 'ok' },
      })

      await get('https://external.api.com/data')

      const calledUrl = requestMock.mock.calls[0][0].url
      expect(calledUrl).toBe('https://external.api.com/data')
    })

    it('appends query string params for GET requests', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 0, data: [], message: 'ok' },
      })

      await get('/items', { page: 1, q: 'test' })

      const calledUrl: string = requestMock.mock.calls[0][0].url
      expect(calledUrl).toContain('page=1')
      expect(calledUrl).toContain('q=test')
    })

    it('skips null, undefined, and empty string params in query string', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 0, data: [], message: 'ok' },
      })

      await get('/items', { a: 'keep', b: null, c: undefined, d: '' })

      const calledUrl: string = requestMock.mock.calls[0][0].url
      expect(calledUrl).toContain('a=keep')
      expect(calledUrl).not.toContain('b=')
      expect(calledUrl).not.toContain('c=')
      expect(calledUrl).not.toContain('d=')
    })
  })

  // --- Auth header injection ---

  describe('Bearer token header injection', () => {
    it('includes Authorization header when token is set', async () => {
      authStore.getState().setAuth({ token: 'my-jwt-token', userId: 1, userType: 1 })

      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 0, data: {}, message: 'ok' },
      })

      await post('/data', { foo: 'bar' })

      const headers = requestMock.mock.calls[0][0].header
      expect(headers['Authorization']).toBe('Bearer my-jwt-token')
    })

    it('omits Authorization header when no token is set', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 0, data: {}, message: 'ok' },
      })

      await get('/public')

      const headers = requestMock.mock.calls[0][0].header
      expect(headers['Authorization']).toBeUndefined()
    })
  })

  // --- HTTP methods ---

  describe('HTTP methods', () => {
    const successResponse = {
      statusCode: 200,
      data: { code: 0, data: 'result', message: 'ok' },
    }

    it('get sends GET method', async () => {
      requestMock.mockResolvedValue(successResponse)
      await get('/endpoint')
      expect(requestMock.mock.calls[0][0].method).toBe('GET')
    })

    it('post sends POST method with data', async () => {
      requestMock.mockResolvedValue(successResponse)
      await post('/endpoint', { name: 'test' })
      expect(requestMock.mock.calls[0][0].method).toBe('POST')
      expect(requestMock.mock.calls[0][0].data).toEqual({ name: 'test' })
    })

    it('put sends PUT method with data', async () => {
      requestMock.mockResolvedValue(successResponse)
      await put('/endpoint', { id: 1 })
      expect(requestMock.mock.calls[0][0].method).toBe('PUT')
      expect(requestMock.mock.calls[0][0].data).toEqual({ id: 1 })
    })

    it('del sends DELETE method', async () => {
      requestMock.mockResolvedValue(successResponse)
      await del('/endpoint/1')
      expect(requestMock.mock.calls[0][0].method).toBe('DELETE')
    })
  })

  // --- 401 handling ---

  describe('401 response handling', () => {
    it('clears auth, resets token-bound state, redirects, and preserves the message on authenticated 401', async () => {
      authStore.getState().setAuth({ token: 'old-token', userId: 1, userType: 1 })
      const socketReset = vi.spyOn(chatSocket, 'reset')
      const unreadReset = vi.spyOn(unreadStore.getState(), 'reset')
      socketReset.mockClear()
      unreadReset.mockClear()
      unreadStore.setState({ total: 4 })

      requestMock.mockResolvedValue({
        statusCode: 401,
        data: { code: 401, message: '登录已过期' },
      })

      await expect(get('/protected')).rejects.toThrow('登录已过期')

      // Auth should be cleared
      expect(authStore.getState().token).toBeNull()
      expect(unreadStore.getState().total).toBe(0)
      expect(socketReset).toHaveBeenCalledOnce()
      expect(unreadReset).toHaveBeenCalledOnce()

      // Should redirect to profile page
      expect(reLaunchMock).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
      socketReset.mockRestore()
      unreadReset.mockRestore()
    })

    it('preserves the invite before redirect and sends it with the next WeChat registration', async () => {
      authStore.getState().setAuth({ token: 'old-token', userId: 1 })
      rememberReferralEntry('97', true)
      expect(getPendingReferrer()).toBeNull()
      reLaunchMock.mockImplementationOnce(() => expect(getPendingReferrer()).toBe(97))
      requestMock.mockResolvedValueOnce({ statusCode: 401, data: { message: 'Unauthorized' } })

      await expect(recordActivity()).rejects.toThrow('Unauthorized')

      requestMock.mockResolvedValueOnce({ statusCode: 201, data: { code: 0, data: { userId: 98 } } })
      await loginByWechat('wx-code', 'phone-code')
      expect(requestMock).toHaveBeenLastCalledWith(expect.objectContaining({
        data: { code: 'wx-code', phoneCode: 'phone-code', referrerId: 97 },
      }))
      expect(getPendingReferrer()).toBeNull()
    })

    it('does not preserve an invite after the server confirmed the session', async () => {
      authStore.getState().setAuth({ token: 'valid-token', userId: 1 })
      rememberReferralEntry('97', true)
      const confirm = captureReferralEntryCleanup()
      requestMock.mockResolvedValueOnce({ statusCode: 200, data: { code: 0 } })
      await recordActivity().then(confirm)
      requestMock.mockResolvedValueOnce({ statusCode: 401, data: { message: 'Unauthorized' } })

      await expect(get('/protected')).rejects.toThrow('Unauthorized')

      expect(getPendingReferrer()).toBeNull()
    })

    it.each(['98', '97'])('keeps invite %s from a new launch when the earlier entry is cleared', async (ref) => {
      authStore.getState().setAuth({ token: 'cached-token', userId: 1 })
      rememberReferralEntry('97', true)
      const clearEarlierEntry = captureReferralEntryCleanup()
      rememberReferralEntry(ref, true, true)
      clearEarlierEntry()
      requestMock.mockResolvedValueOnce({ statusCode: 401, data: { message: 'Unauthorized' } })

      await expect(recordActivity()).rejects.toThrow('Unauthorized')

      expect(getPendingReferrer()).toBe(Number(ref))
    })

    it('preserves the message without redirecting on unauthenticated 401', async () => {
      requestMock.mockResolvedValue({
        statusCode: 401,
        data: { code: 401, message: '手机号或密码错误' },
      })

      await expect(post('/auth/login/phone', {
        phone: '13800000000',
        password: 'wrong-password',
      })).rejects.toThrow('手机号或密码错误')

      expect(reLaunchMock).not.toHaveBeenCalled()
    })

    it('does not clear a newer auth session for a stale 401', async () => {
      authStore.getState().setAuth({ token: 'account-a', userId: 1, userType: 1 })
      rememberReferralEntry('97', true)
      let resolve!: (response: { statusCode: number, data: { code: number, message: string } }) => void
      requestMock.mockReturnValue(new Promise((done) => { resolve = done }))

      const pending = get('/protected')
      authStore.getState().setAuth({ token: 'account-b', userId: 2, userType: 1 })
      resolve({ statusCode: 401, data: { code: -1, message: 'Unauthorized' } })

      await expect(pending).rejects.toThrow('Unauthorized')
      expect(authStore.getState().token).toBe('account-b')
      expect(reLaunchMock).not.toHaveBeenCalled()
      expect(getPendingReferrer()).toBeNull()
    })
  })

  // --- Error handling ---

  describe('error response handling', () => {
    it('throws on non-2xx status codes', async () => {
      requestMock.mockResolvedValue({
        statusCode: 500,
        data: { message: 'Internal server error' },
      })

      await expect(get('/fail')).rejects.toMatchObject({ message: 'Internal server error', statusCode: 500 })
    })

    it('throws generic message when server provides no message', async () => {
      requestMock.mockResolvedValue({
        statusCode: 503,
        data: {},
      })

      await expect(get('/fail')).rejects.toThrow('Request failed with status 503')
    })

    it('throws when API response code is non-zero', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 1001, data: null, message: '参数错误' },
      })

      await expect(post('/action')).rejects.toThrow('参数错误')
    })

    it('throws fallback message when code is non-zero with no message', async () => {
      requestMock.mockResolvedValue({
        statusCode: 200,
        data: { code: 999, data: null, message: '' },
      })

      await expect(get('/bad')).rejects.toThrow('Request failed')
    })

    it('translates nested career validation messages', async () => {
      requestMock.mockResolvedValue({
        statusCode: 400,
        data: { message: ['careers.2.startDate must be a valid ISO 8601 date string'] },
      })

      await expect(put('/players/me/partial', {})).rejects.toThrow('第 3 条履历的开始时间格式不正确，请按 YYYY-MM 填写，例如 2024-03')
    })
  })

  // --- upload ---

  describe('upload', () => {
    it('uploads file with correct parameters', async () => {
      authStore.getState().setAuth({ token: 'upload-token', userId: 1, userType: 1 })

      uploadFileMock.mockResolvedValue({
        statusCode: 200,
        data: JSON.stringify({ code: 0, data: { url: '/uploads/file.jpg' }, message: 'ok' }),
      })

      const result = await upload('/tmp/file.jpg', 'avatar')

      expect(uploadFileMock).toHaveBeenCalledWith(
        expect.objectContaining({
          filePath: '/tmp/file.jpg',
          name: 'file',
          header: { Authorization: 'Bearer upload-token' },
          formData: { purpose: 'avatar' },
        }),
      )
      expect(result).toContain('/uploads/file.jpg')
    })

    it('uploads without purpose when not provided', async () => {
      uploadFileMock.mockResolvedValue({
        statusCode: 200,
        data: JSON.stringify({ code: 0, data: { url: '/uploads/file.jpg' }, message: 'ok' }),
      })

      await upload('/tmp/file.jpg')

      expect(uploadFileMock.mock.calls[0][0].formData).toBeUndefined()
    })

    it('handles 401 on upload', async () => {
      authStore.getState().setAuth({ token: 'upload-token', userId: 1, userType: 1 })
      uploadFileMock.mockResolvedValue({
        statusCode: 401,
        data: JSON.stringify({ code: 401, message: '登录已过期' }),
      })

      await expect(upload('/tmp/file.jpg')).rejects.toThrow('登录已过期')
      expect(reLaunchMock).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
    })

    it('handles authenticated upload 401 with a non-JSON body', async () => {
      authStore.getState().setAuth({ token: 'upload-token', userId: 1, userType: 1 })
      uploadFileMock.mockResolvedValue({
        statusCode: 401,
        data: '',
      })

      await expect(upload('/tmp/file.jpg')).rejects.toThrow('Unauthorized')
      expect(authStore.getState().token).toBeNull()
      expect(reLaunchMock).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
    })

    it('throws when upload API returns non-zero code', async () => {
      uploadFileMock.mockResolvedValue({
        statusCode: 200,
        data: JSON.stringify({ code: 1, data: null, message: '文件过大' }),
      })

      await expect(upload('/tmp/big.zip')).rejects.toThrow('文件过大')
    })
  })
})
