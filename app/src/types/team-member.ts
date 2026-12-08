import type { AvatarUser } from './user'

export type TeamMemberRole = 'owner' | 'admin' | 'member'

export interface TeamMember {
  id: number
  teamId: number
  playerId: number
  status: 'pending' | 'active' | 'requested' | 'rejected'
  role: TeamMemberRole
  invitedBy: number | null
  invitedAt: string
  joinedAt: string | null
  team?: { id: number; teamName: string; teamShortName?: string }
  player?: { id: number; userId: number; realName?: string; residenceLocation?: string }
}

export interface PlayerLookupResult {
  id: number
  realName?: string
  residenceLocation?: string
  user?: AvatarUser
}

export interface MembershipNotificationCounts {
  invitations: number
  joinRequests: number
}

export interface TeamIdentity {
  membershipId: number | null
  teamId: number
  role: TeamMemberRole
  canManage: boolean
  team: { id: number; teamName: string; teamShortName?: string }
}
