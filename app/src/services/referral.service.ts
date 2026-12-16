import { get, post } from '@/utils/request'
import type { ClaimReferralRewardResult, ReferralProgress } from '@/types'

export function getReferralTasks(page = 1): Promise<ReferralProgress> {
  return get<ReferralProgress>('/referrals/tasks', { page })
}

export function claimReferralReward(): Promise<ClaimReferralRewardResult> {
  return post<ClaimReferralRewardResult>('/referrals/rewards/claim')
}
