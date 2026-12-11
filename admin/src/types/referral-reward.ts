import type { PaginatedResult } from './api'

export type ReferralRewardLinkStatus = 'available' | 'assigned'

export interface ReferralRewardLinkUser {
  id: number
  nickname: string | null
  phone: string | null
  playerName: string | null
  teamName: string | null
}

export interface ReferralRewardLinkItem {
  id: number
  url: string
  note: string | null
  status: ReferralRewardLinkStatus
  assignedAt: string | null
  createdAt: string
  assignedUser: ReferralRewardLinkUser | null
  creator: { id: number; nickname: string | null; phone: string | null } | null
}

export interface ReferralRewardLinkStats {
  total: number
  available: number
  assigned: number
}

export interface ReferralRewardLinkListResult extends PaginatedResult<ReferralRewardLinkItem> {
  stats: ReferralRewardLinkStats
}

export interface BatchCreateReferralRewardResult {
  totalSubmitted: number
  createdCount: number
  skippedDuplicateCount: number
}
