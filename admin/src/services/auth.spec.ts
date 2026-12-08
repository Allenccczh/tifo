vi.mock('@/services/request', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

import request from '@/services/request'
import { login, getProfile } from '@/services/auth'

describe('auth service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('login calls POST /auth/login/phone with phone and password', async () => {
    const mockResponse = { token: 'tok', userId: 1, userType: 9, nickname: null, avatarUrl: null, phone: '13800000001' }
    vi.mocked(request.post).mockResolvedValue(mockResponse)

    const result = await login('13800000001', 'secret')

    expect(request.post).toHaveBeenCalledWith('/auth/login/phone', { phone: '13800000001', password: 'secret' })
    expect(result).toEqual(mockResponse)
  })

  it('getProfile calls GET /auth/profile', async () => {
    const mockProfile = { id: 1, phone: '13800000001', userType: 9 }
    vi.mocked(request.get).mockResolvedValue(mockProfile)

    const result = await getProfile()

    expect(request.get).toHaveBeenCalledWith('/auth/profile')
    expect(result).toEqual(mockProfile)
  })
})
