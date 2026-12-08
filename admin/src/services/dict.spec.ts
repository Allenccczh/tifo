vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import request from '@/services/request'
import {
  getPositions,
  createDictEntry,
  editDictEntry,
  deleteDictEntry,
  getCustomCompetitions,
  editCustomCompetition,
  mergeCustomCompetition,
  promoteCustomCompetition,
} from '@/services/dict'

describe('dict service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getPositions calls GET /dict/positions', async () => {
    vi.mocked(request.get).mockResolvedValue([])
    await getPositions()
    expect(request.get).toHaveBeenCalledWith('/dict/positions')
  })

  it('createDictEntry calls POST /admin/dict/:type', async () => {
    vi.mocked(request.post).mockResolvedValue({ id: 1 })
    await createDictEntry('positions', { name: 'GK' })
    expect(request.post).toHaveBeenCalledWith('/admin/dict/positions', { name: 'GK' })
  })

  it('editDictEntry calls PUT /admin/dict/:type/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({ id: 1 })
    await editDictEntry('positions', 1, { name: 'CB' })
    expect(request.put).toHaveBeenCalledWith('/admin/dict/positions/1', { name: 'CB' })
  })

  it('deleteDictEntry calls DELETE /admin/dict/:type/:id', async () => {
    vi.mocked(request.delete).mockResolvedValue({})
    await deleteDictEntry('positions', 1)
    expect(request.delete).toHaveBeenCalledWith('/admin/dict/positions/1')
  })

  it('getCustomCompetitions calls GET /admin/custom-competitions', async () => {
    vi.mocked(request.get).mockResolvedValue([])
    await getCustomCompetitions()
    expect(request.get).toHaveBeenCalledWith('/admin/custom-competitions')
  })

  it('editCustomCompetition calls PUT /admin/custom-competitions', async () => {
    vi.mocked(request.put).mockResolvedValue({ updated: 1 })
    await editCustomCompetition('中冠', '中冠联赛')
    expect(request.put).toHaveBeenCalledWith('/admin/custom-competitions', {
      source: '中冠',
      value: '中冠联赛',
    })
  })

  it('mergeCustomCompetition calls POST /admin/custom-competitions/merge', async () => {
    vi.mocked(request.post).mockResolvedValue({ merged: 1, competitionId: 5 })
    await mergeCustomCompetition('中冠', 5)
    expect(request.post).toHaveBeenCalledWith('/admin/custom-competitions/merge', {
      source: '中冠',
      competitionId: 5,
    })
  })

  it('promoteCustomCompetition calls POST /admin/custom-competitions/promote', async () => {
    vi.mocked(request.post).mockResolvedValue({ merged: 1 })
    const payload = { source: '中冠', name: '中冠', type: 'league', level: 'national' }
    await promoteCustomCompetition(payload)
    expect(request.post).toHaveBeenCalledWith('/admin/custom-competitions/promote', payload)
  })
})
