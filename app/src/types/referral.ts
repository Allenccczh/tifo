export interface ReferralTaskStatus {
  tasks: {
    registered: boolean
    playerScore: boolean
    invitedUser: boolean
  }
  completedCount: number
  total: number
  canClaim: boolean
  claimed: boolean
  claimedAt: string | null
  rewardUrl: string | null
  rewardNote: string | null
}

export interface ClaimReferralRewardResult {
  claimed: true
  claimedAt: string
  rewardUrl: string
  rewardNote: string | null
}
