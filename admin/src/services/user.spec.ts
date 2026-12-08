vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), put: vi.fn() },
}))

import request from '@/services/request'
import { getUsers, getUserDetail, editUser, setRoleVerification } from '@/services/user'

describe('user service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getUsers calls GET /admin/users with params', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0 })
    await getUsers({ page: 1, phone: '138' })
    expect(request.get).toHaveBeenCalledWith('/admin/users', { params: { page: 1, phone: '138' } })
  })

  it('getUsers forwards the role filter', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0 })
    await getUsers({ page: 1, role: 'team' })
    expect(request.get).toHaveBeenCalledWith('/admin/users', { params: { page: 1, role: 'team' } })
  })

  it('getUserDetail calls GET /admin/users/:id', async () => {
    vi.mocked(request.get).mockResolvedValue({ id: 5 })
    await getUserDetail(5)
    expect(request.get).toHaveBeenCalledWith('/admin/users/5')
  })

  it('editUser calls PUT /admin/users/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({ id: 5 })
    await editUser(5, { nickname: 'New' })
    expect(request.put).toHaveBeenCalledWith('/admin/users/5', { nickname: 'New' })
  })

  it('setRoleVerification updates one role', async () => {
    vi.mocked(request.put).mockResolvedValue({ role: 'team', profileId: 8, isVerified: true })
    await setRoleVerification(5, 'team', true)
    expect(request.put).toHaveBeenCalledWith('/admin/users/5/verifications/team', { isVerified: true })
  })
})
