import { get, post, put, del } from '@/utils/request'
import type { TeamIdentity, TeamMember, TeamMemberRole, MembershipNotificationCounts, ListResult } from '@/types'

export function invitePlayer(teamId: number, playerId: number, role: Exclude<TeamMemberRole, 'owner'> = 'member') {
  return post<TeamMember>('/team-members/invite', { teamId, playerId, role })
}

export function requestJoin(teamId: number) {
  return post<TeamMember>('/team-members/request', { teamId })
}

export function getJoinRequests() {
  return get<ListResult<TeamMember>>('/team-members/requests/mine')
}

export function getMySentRequests() {
  return get<ListResult<TeamMember>>('/team-members/requests/sent')
}

export function approveRequest(id: number, action: 'accept' | 'reject') {
  return put<TeamMember>(`/team-members/${id}/approve`, { action })
}

export function getMembershipNotificationCounts() {
  return get<MembershipNotificationCounts>('/team-members/notifications/count')
}

export function respondInvitation(id: number, action: 'accept' | 'reject') {
  return put<TeamMember>(`/team-members/${id}/respond`, { action })
}

export function leaveTeam(id: number) {
  return del<{ ok: boolean }>(`/team-members/${id}/leave`)
}

export function removeMember(id: number) {
  return del<{ ok: boolean }>(`/team-members/${id}/remove`)
}

export function updateMemberRole(id: number, role: Exclude<TeamMemberRole, 'owner'>) {
  return put<TeamMember>(`/team-members/${id}/role`, { role })
}

export function getMyInvitations() {
  return get<ListResult<TeamMember>>('/team-members/invitations/mine')
}

export function getMyTeamIdentities() {
  return get<ListResult<TeamIdentity>>('/team-members/mine')
}

export function getTeamsForPlayer(playerId: number) {
  return get<ListResult<TeamMember>>(`/team-members/by-player/${playerId}`)
}

export function getMembersForTeam(teamId: number) {
  return get<ListResult<TeamMember>>(`/team-members/by-team/${teamId}`)
}
