import request from './request'
import type { PaginatedResult } from '@/types/api'
import type { Match } from '@/types/match'
import type { TeamProfile } from '@/types/team'

export function getMatches(params?: Record<string, any>): Promise<PaginatedResult<Match>> {
  return request.get('/matches', { params })
}

export function getMatchDetail(id: number): Promise<Match> {
  return request.get(`/matches/${id}`)
}

export function createMatch(data: Record<string, any>) {
  return request.post('/admin/matches', data)
}

export function editMatch(id: number, data: Record<string, any>) {
  return request.put(`/admin/matches/${id}`, data)
}

export function deleteMatch(id: number) {
  return request.delete(`/admin/matches/${id}`)
}

export function getMatchTeams(keyword?: string): Promise<PaginatedResult<Pick<TeamProfile, 'id' | 'teamName' | 'teamShortName'>>> {
  return request.get('/teams', { params: { keyword, pageSize: 30 } })
}
