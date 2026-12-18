export interface ReferralTaskStatus {
  invitedCount: number
  qualifiedCount: number
  claimedCount: number
  claimableCount: number
  rewardLimit: number
  tasks: { playerScore: boolean }
  rewards: {
    sequence: number
    claimedAt: string
    rewardUrl: string
    rewardNote: string | null
  }[]
}

export interface ReferralProgress extends ReferralTaskStatus {
  page: number
  pages: number
  invitees: {
    number: number
    nickname: string | null
    avatarUrl: string | null
    unavailable: boolean
    qualified: boolean
    teamCreated: boolean
    jobPublished: boolean
    review: 'none' | 'pending' | 'rejected' | 'approved'
  }[]
}

export interface ClaimReferralRewardResult extends ReferralTaskStatus {
  grantedCount: number
}
