vi.mock('@/services/request', () => ({
  default: { get: vi.fn() },
}))

import request from '@/services/request'
import { getStats } from '@/services/dashboard'

describe('dashboard service', () => {
  it('getStats calls GET /admin/dashboard/stats', async () => {
    const stats = { totalUsers: 10 }
    vi.mocked(request.get).mockResolvedValue(stats)
    const result = await getStats()
    expect(request.get).toHaveBeenCalledWith('/admin/dashboard/stats')
    expect(result).toEqual(stats)
  })
})
