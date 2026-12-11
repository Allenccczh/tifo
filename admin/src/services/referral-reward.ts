import request from './request'
import type {
  BatchCreateReferralRewardResult,
  ReferralRewardLinkListResult,
  ReferralRewardLinkStatus,
} from '@/types/referral-reward'

const WRAPPING_QUOTES_RE = /^[\s"'“”‘’]+|[\s"'“”‘’]+$/g

export function parseBatchRewardUrls(raw: string): string[] {
  return raw
    .split(/[\r\n,，]+/)
    .map((item) => item.replace(WRAPPING_QUOTES_RE, '').trim())
    .filter(Boolean)
}

export function isValidHttpUrl(url: string): boolean {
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
