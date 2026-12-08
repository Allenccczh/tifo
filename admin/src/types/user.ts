export type Role = 'player' | 'team' | 'agent' | 'admin'

export const ROLE_LABELS: Record<Role, string> = {
  player: '球员',
  team: '球队',
  agent: '经纪',
  admin: '管理员',
}

export interface User {
  id: number
  phone: string
  nickname: string | null
  avatarUrl: string | null
  userType: number
  roles?: Role[]
  isActive: boolean
  playerProfile?: { id: number; isVerified: boolean; identityVerifiedAt?: string | null } | null
  teamProfile?: { id: number; isVerified: boolean } | null
  createdAt: string
}

export interface LoginResponse {
  token: string
  userId: number
  userType: number
  roles?: Role[]
  nickname: string | null
  avatarUrl: string | null
  phone: string
}
