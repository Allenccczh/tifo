vi.mock('@/services/request', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}))

import request from '@/services/request'
import {
  getPlayers,
  getTeams,
  getPlayerDetail,
  getTeamDetail,
  auditPlayer,
  auditTeam,
  editPlayer,
  editTeam,
} from '@/services/admin'

describe('admin service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getPlayers calls GET /admin/players with params', async () => {
    vi.mocked(request.get).mockResolvedValue({ list: [], total: 0 })
    await getPlayers({ page: 1, pageSize: 10, auditStatus: 0 })
    expect(request.get).toHaveBeenCalledWith('/admin/players', { params: { page: 1, pageSize: 10, auditStatus: 0 } })
  })

  it('getTeams calls GET /admin/teams', async () => {
    vi.mocked(request.get).mockResolvedValue({ list: [], total: 0 })
    await getTeams({ page: 1 })
    expect(request.get).toHaveBeenCalledWith('/admin/teams', { params: { page: 1 } })
  })

  it('getPlayerDetail calls GET /admin/players/:id', async () => {
    vi.mocked(request.get).mockResolvedValue({ id: 5 })
    await getPlayerDetail(5)
    expect(request.get).toHaveBeenCalledWith('/admin/players/5')
  })

  it('getTeamDetail calls GET /admin/teams/:id', async () => {
    vi.mocked(request.get).mockResolvedValue({ id: 3 })
    await getTeamDetail(3)
    expect(request.get).toHaveBeenCalledWith('/admin/teams/3')
  })

  it('auditPlayer calls POST /admin/players/:id/audit', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await auditPlayer(5, { action: 'approve' })
    expect(request.post).toHaveBeenCalledWith('/admin/players/5/audit', { action: 'approve' })
  })

  it('auditTeam calls POST /admin/teams/:id/audit', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await auditTeam(3, { action: 'reject', reason: '信息不完整' })
    expect(request.post).toHaveBeenCalledWith('/admin/teams/3/audit', { action: 'reject', reason: '信息不完整' })
  })

  it('auditPlayer supports takedown of an approved profile', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await auditPlayer(5, { action: 'takedown', reason: '违规' })
    expect(request.post).toHaveBeenCalledWith('/admin/players/5/audit', { action: 'takedown', reason: '违规' })
  })

  it('auditTeam uses rejection for an approved profile', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await auditTeam(3, { action: 'reject', reason: '虚假信息' })
    expect(request.post).toHaveBeenCalledWith('/admin/teams/3/audit', { action: 'reject', reason: '虚假信息' })
  })

  it('editPlayer calls PUT /admin/players/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({})
    await editPlayer(5, { realName: '张三' })
    expect(request.put).toHaveBeenCalledWith('/admin/players/5', { realName: '张三' })
  })

  it('editTeam calls PUT /admin/teams/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({})
    await editTeam(3, { teamName: '蓝队' })
    expect(request.put).toHaveBeenCalledWith('/admin/teams/3', { teamName: '蓝队' })
  })
})
