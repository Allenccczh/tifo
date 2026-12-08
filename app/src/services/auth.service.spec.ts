import { beforeEach, describe, expect, it, vi } from 'vitest'

const postMock = vi.fn()
const getMock = vi.fn()
const putMock = vi.fn()
const delMock = vi.fn()

vi.mock('@/utils/request', () => ({
  post: postMock,
  get: getMock,
  put: putMock,
  del: delMock,
}))

describe('auth.service', async () => {
  const {
    loginByWechat,
    loginByPhone,
    getProfile,
    setUserType,
    updateProfile,
    setPassword,
    deleteAccount,
  } = await import('./auth.service')

  beforeEach(() => {
    postMock.mockReset()
    getMock.mockReset()
    putMock.mockReset()
    delMock.mockReset()
  })

  describe('loginByWechat', () => {
    it('calls POST /auth/login/wechat with login and phone codes', async () => {
      const mockResponse = { token: 'jwt-token', userId: 1, userType: 0 }
      postMock.mockResolvedValue(mockResponse)

      const result = await loginByWechat('wx-code-123', 'phone-code-456')

      expect(postMock).toHaveBeenCalledWith('/auth/login/wechat', {
        code: 'wx-code-123',
        phoneCode: 'phone-code-456',
      })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('loginByPhone', () => {
    it('calls POST /auth/login/phone with phone and password', async () => {
      const mockResponse = { token: 'phone-token', userId: 2, userType: 1 }
      postMock.mockResolvedValue(mockResponse)

      const result = await loginByPhone('13800138000', 'secret123')

      expect(postMock).toHaveBeenCalledWith('/auth/login/phone', { phone: '13800138000', password: 'secret123' })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('getProfile', () => {
    it('calls GET /auth/profile', async () => {
      const mockUser = { id: 1, openid: 'openid-1', userType: 1, nickname: 'Player' }
      getMock.mockResolvedValue(mockUser)

      const result = await getProfile()

      expect(getMock).toHaveBeenCalledWith('/auth/profile')
      expect(result).toEqual(mockUser)
    })
  })

  describe('setUserType', () => {
    it('calls PUT /auth/user-type with payload', async () => {
      const mockResponse = { token: 'new-token', userType: 1 }
      putMock.mockResolvedValue(mockResponse)

      const result = await setUserType({ userType: 1 })

      expect(putMock).toHaveBeenCalledWith('/auth/user-type', { userType: 1 })
      expect(result).toEqual(mockResponse)
    })

    it('supports team user type', async () => {
      const mockResponse = { token: 'team-token', userType: 2 }
      putMock.mockResolvedValue(mockResponse)

      const result = await setUserType({ userType: 2 })

      expect(putMock).toHaveBeenCalledWith('/auth/user-type', { userType: 2 })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('updateProfile', () => {
    it('calls PUT /auth/profile with nickname', async () => {
      const mockUser = { id: 1, openid: 'openid-1', userType: 1, nickname: 'NewName' }
      putMock.mockResolvedValue(mockUser)

      const result = await updateProfile({ nickname: 'NewName' })

      expect(putMock).toHaveBeenCalledWith('/auth/profile', { nickname: 'NewName' })
      expect(result).toEqual(mockUser)
    })

    it('calls PUT /auth/profile with avatarUrl', async () => {
      const mockUser = { id: 1, openid: 'openid-1', userType: 1, avatarUrl: '/uploads/new.jpg' }
      putMock.mockResolvedValue(mockUser)

      const result = await updateProfile({ avatarUrl: '/uploads/new.jpg' })

      expect(putMock).toHaveBeenCalledWith('/auth/profile', { avatarUrl: '/uploads/new.jpg' })
      expect(result).toEqual(mockUser)
    })

    it('calls PUT /auth/profile with both nickname and avatarUrl', async () => {
      const data = { nickname: 'Updated', avatarUrl: '/uploads/avatar.jpg' }
      putMock.mockResolvedValue({ id: 1, ...data })

      await updateProfile(data)

      expect(putMock).toHaveBeenCalledWith('/auth/profile', data)
    })
  })

  describe('setPassword', () => {
    it('calls PUT /auth/password with phoneCode and password', async () => {
      putMock.mockResolvedValue({ success: true })

      const result = await setPassword('fresh-code', 'newpass1')

      expect(putMock).toHaveBeenCalledWith('/auth/password', {
        phoneCode: 'fresh-code',
        password: 'newpass1',
      })
      expect(result).toEqual({ success: true })
    })
  })

  describe('deleteAccount', () => {
    it('calls DELETE /auth/account', async () => {
      delMock.mockResolvedValue({ success: true })

      const result = await deleteAccount()

      expect(delMock).toHaveBeenCalledWith('/auth/account')
      expect(result).toEqual({ success: true })
    })
  })
})
