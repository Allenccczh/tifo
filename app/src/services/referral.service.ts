import { get, post } from '@/utils/request'
import type { ReferralTaskStatus } from '@/types'

export function getReferralTasks(): Promise<ReferralTaskStatus> {
  return get<ReferralTaskStatus>('/referrals/tasks')
}

export function claimReferralReward(): Promise<{ claimed: boolean }> {
  return post<{ claimed: boolean }>('/referrals/reward')
}
