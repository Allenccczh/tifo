import { get, put, post } from '@/utils/request'
import type {
  PlayerProfile,
  TeamProfile,
  AdminFilterParams,
  AuditActionPayload,
  AuditedProfile,
  PaginatedResult,
} from '@/types'

// Generic admin CRUD helpers
function adminList<T>(entity: string) {
  return (params?: AdminFilterParams) => get<PaginatedResult<T>>(`/admin/${entity}`, params)
}
function adminDetail<T>(entity: string) {
  return (id: number) => get<T>(`/admin/${entity}/${id}`)
}
function adminEdit<T>(entity: string) {
  return (id: number, data: Partial<T>) => put<T>(`/admin/${entity}/${id}`, data)
}
function adminAudit(entity: string) {
  return (id: number, payload: AuditActionPayload) => post<void>(`/admin/${entity}/${id}/audit`, payload)
}

export const getAdminPlayers = adminList<AuditedProfile<PlayerProfile>>('players')
export const getAdminTeams = adminList<AuditedProfile<TeamProfile>>('teams')
export const getAdminPlayerDetail = adminDetail<AuditedProfile<PlayerProfile>>('players')
export const getAdminTeamDetail = adminDetail<AuditedProfile<TeamProfile>>('teams')
export const editAdminPlayer = adminEdit<PlayerProfile>('players')
export const editAdminTeam = adminEdit<TeamProfile>('teams')
export const auditPlayer = adminAudit('players')
export const auditTeam = adminAudit('teams')
