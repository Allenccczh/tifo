vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import request from '@/services/request'
import { getMatches, getMatchDetail, createMatch, editMatch, deleteMatch } from '@/services/match'

describe('match service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getMatches calls GET /matches', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0 })
    await getMatches({ page: 1 })
    expect(request.get).toHaveBeenCalledWith('/matches', { params: { page: 1 } })
  })

  it('getMatchDetail calls GET /matches/:id', async () => {
    vi.mocked(request.get).mockResolvedValue({ id: 1 })
    await getMatchDetail(1)
    expect(request.get).toHaveBeenCalledWith('/matches/1')
  })

  it('createMatch calls POST /admin/matches', async () => {
    vi.mocked(request.post).mockResolvedValue({ id: 1 })
    await createMatch({ homeTeam: 'A' })
    expect(request.post).toHaveBeenCalledWith('/admin/matches', { homeTeam: 'A' })
  })

  it('editMatch calls PUT /admin/matches/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({ id: 1 })
    await editMatch(1, { homeTeam: 'B' })
    expect(request.put).toHaveBeenCalledWith('/admin/matches/1', { homeTeam: 'B' })
  })

  it('deleteMatch calls DELETE /admin/matches/:id', async () => {
    vi.mocked(request.delete).mockResolvedValue({})
    await deleteMatch(1)
    expect(request.delete).toHaveBeenCalledWith('/admin/matches/1')
  })
})
