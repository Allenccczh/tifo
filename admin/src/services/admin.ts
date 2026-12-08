import request from './request'
import type { AdminFilterParams, AuditActionPayload } from '@/types/admin'
import type { PaginatedResult } from '@/types/api'
import type { PlayerProfile } from '@/types/player'
import type { TeamProfile } from '@/types/team'

export function getPlayers(params?: AdminFilterParams): Promise<PaginatedResult<PlayerProfile>> {
  return request.get('/admin/players', { params })
}

export function getTeams(params?: AdminFilterParams): Promise<PaginatedResult<TeamProfile>> {
  return request.get('/admin/teams', { params })
}

export function getPlayerDetail(id: number): Promise<PlayerProfile> {
  return request.get(`/admin/players/${id}`)
}

export function getTeamDetail(id: number): Promise<TeamProfile> {
  return request.get(`/admin/teams/${id}`)
}

export function auditPlayer(id: number, payload: AuditActionPayload) {
  return request.post(`/admin/players/${id}/audit`, payload)
}

export function auditTeam(id: number, payload: AuditActionPayload) {
  return request.post(`/admin/teams/${id}/audit`, payload)
}

export function editPlayer(id: number, data: Record<string, unknown>) {
  return request.put(`/admin/players/${id}`, data)
}

export function editTeam(id: number, data: Record<string, unknown>) {
  return request.put(`/admin/teams/${id}`, data)
}
