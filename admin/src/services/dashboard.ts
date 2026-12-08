import request from './request'

export interface DashboardStats {
  totalUsers: number
  totalPlayers: number
  totalTeams: number
  pendingPlayerAudits: number
  pendingTeamAudits: number
  pendingAgentAudits: number
  todayNewUsers: number
}

export function getStats(): Promise<DashboardStats> {
  return request.get('/admin/dashboard/stats')
}
