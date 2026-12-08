import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/request', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))

import { get, post, put, del } from '@/utils/request'
import * as svc from './team-member.service'

describe('team-member.service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('invitePlayer posts to /team-members/invite', async () => {
    await svc.invitePlayer(3, 7)
    expect(post).toHaveBeenCalledWith('/team-members/invite', { teamId: 3, playerId: 7, role: 'member' })
  })

  it('invitePlayer can invite an admin', async () => {
    await svc.invitePlayer(3, 7, 'admin')
    expect(post).toHaveBeenCalledWith('/team-members/invite', { teamId: 3, playerId: 7, role: 'admin' })
  })

  it('respondInvitation puts to /team-members/:id/respond', async () => {
    await svc.respondInvitation(1, 'accept')
    expect(put).toHaveBeenCalledWith('/team-members/1/respond', { action: 'accept' })
  })

  it('leaveTeam deletes /team-members/:id/leave', async () => {
    await svc.leaveTeam(1)
    expect(del).toHaveBeenCalledWith('/team-members/1/leave')
  })

  it('removeMember deletes /team-members/:id/remove', async () => {
    await svc.removeMember(1)
    expect(del).toHaveBeenCalledWith('/team-members/1/remove')
  })

  it('getMyInvitations gets /team-members/invitations/mine', async () => {
    await svc.getMyInvitations()
    expect(get).toHaveBeenCalledWith('/team-members/invitations/mine')
  })

  it('getMySentRequests gets /team-members/requests/sent', async () => {
    await svc.getMySentRequests()
    expect(get).toHaveBeenCalledWith('/team-members/requests/sent')
  })

  it('getMyTeamIdentities gets /team-members/mine', async () => {
    await svc.getMyTeamIdentities()
    expect(get).toHaveBeenCalledWith('/team-members/mine')
  })

  it('getTeamsForPlayer gets /team-members/by-player/:id', async () => {
    await svc.getTeamsForPlayer(7)
    expect(get).toHaveBeenCalledWith('/team-members/by-player/7')
  })

  it('getMembersForTeam gets /team-members/by-team/:id', async () => {
    await svc.getMembersForTeam(3)
    expect(get).toHaveBeenCalledWith('/team-members/by-team/3')
  })
})
