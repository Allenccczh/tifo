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
}
