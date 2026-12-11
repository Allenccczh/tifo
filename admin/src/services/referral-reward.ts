import request from './request'
import type {
  BatchCreateReferralRewardResult,
  ReferralRewardLinkListResult,
  ReferralRewardLinkStatus,
} from '@/types/referral-reward'

export const MAX_REWARD_URL_LENGTH = 1000
export const MAX_BATCH_REWARD_URLS = 500

const WRAPPING_QUOTES_RE = /^[\s"'“”‘’]+|[\s"'“”‘’]+$/g
const DISALLOWED_URL_CHARS_RE = /[\s\u0000-\u001F\u007F]/

export function parseBatchRewardUrls(raw: string): string[] {
  return raw
    .split(/[\s,，]+/)
    .map((item) => item.replace(WRAPPING_QUOTES_RE, '').trim())
    .filter(Boolean)
}

export function isValidHttpUrl(url: string): boolean {
  if (!url || url.length > MAX_REWARD_URL_LENGTH || DISALLOWED_URL_CHARS_RE.test(url)) {
    return false
  }
  try {
    const parsed = new URL(url)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname)
  } catch {
    return false
  }
}

export function getReferralRewardLinks(params: {
  status?: 'all' | ReferralRewardLinkStatus
  keyword?: string
  page?: number
  pageSize?: number
}): Promise<ReferralRewardLinkListResult> {
  return request.get('/admin/referral-rewards', { params })
}

export function batchCreateReferralRewardLinks(data: {
  urls: string[]
  note?: string
}): Promise<BatchCreateReferralRewardResult> {
  return request.post('/admin/referral-rewards/batch', data)
}

export function deleteReferralRewardLink(id: number): Promise<{ ok: boolean }> {
  return request.delete(`/admin/referral-rewards/${id}`)
}
