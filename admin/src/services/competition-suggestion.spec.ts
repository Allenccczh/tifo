vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import request from '@/services/request'
import {
  getCompetitionSuggestions,
  approveCompetitionSuggestion,
  rejectCompetitionSuggestion,
} from '@/services/competition-suggestion'

describe('competition-suggestion service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getCompetitionSuggestions calls GET with params', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 })
    await getCompetitionSuggestions({ status: 'pending', page: 1, pageSize: 20 })
    expect(request.get).toHaveBeenCalledWith('/admin/competition-suggestions', {
      params: { status: 'pending', page: 1, pageSize: 20 },
    })
  })

  it('approveCompetitionSuggestion posts to approve endpoint', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await approveCompetitionSuggestion(7, { mode: 'create', name: '市超' })
    expect(request.post).toHaveBeenCalledWith('/admin/competition-suggestions/7/approve', {
      mode: 'create',
      name: '市超',
    })
  })

  it('rejectCompetitionSuggestion posts reviewNote', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await rejectCompetitionSuggestion(9, '不合适')
    expect(request.post).toHaveBeenCalledWith('/admin/competition-suggestions/9/reject', {
      reviewNote: '不合适',
    })
  })
})
