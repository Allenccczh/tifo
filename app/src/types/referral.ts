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

export interface ClaimReferralRewardResult extends ReferralTaskStatus {
  grantedCount: number
}
