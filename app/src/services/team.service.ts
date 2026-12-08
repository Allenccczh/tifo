import { get, post, put } from '@/utils/request'
import type {
  TeamProfile,
  CreateTeamPayload,
  UpdateTeamPayload,
  TeamFilterParams,
  PaginatedResult,
} from '@/types'

export function createTeam(data: CreateTeamPayload): Promise<TeamProfile> {
  return post<TeamProfile>('/teams', data)
}

export function getMyTeam(): Promise<TeamProfile> {
  return get<TeamProfile>('/teams/me')
}

export function updateMyTeam(data: UpdateTeamPayload): Promise<TeamProfile> {
  return put<TeamProfile>('/teams/me', data)
}

export function saveMyTeam(data: CreateTeamPayload): Promise<TeamProfile> {
  return put<TeamProfile>('/teams/me/partial', data)
}

export function submitTeamForReview(): Promise<void> {
  return post<void>('/teams/me/submit')
}

export function cancelTeamReview(): Promise<void> {
  return post<void>('/teams/me/cancel-review')
}

export function getTeams(params?: TeamFilterParams): Promise<PaginatedResult<TeamProfile>> {
  return get<PaginatedResult<TeamProfile>>('/teams', params)
}

export function getTeamById(id: number): Promise<TeamProfile> {
  return get<TeamProfile>(`/teams/${id}`)
}

export function getTeamIdByUserId(userId: number): Promise<{ id: number | null }> {
  return get<{ id: number | null }>(`/teams/by-user/${userId}`)
}
