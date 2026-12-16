import { get, post } from '@/utils/request'
import type { ClaimReferralRewardResult, ReferralTaskStatus } from '@/types'

export function getReferralTasks(): Promise<ReferralTaskStatus> {
  return get<ReferralTaskStatus>('/referrals/tasks')
}

export function claimReferralReward(): Promise<ClaimReferralRewardResult> {
  return post<ClaimReferralRewardResult>('/referrals/rewards/claim')
}
