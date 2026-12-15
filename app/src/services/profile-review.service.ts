import { get, post } from '@/utils/request'

export type ProfileReviewTarget = { kind: 'player' | 'team' | 'agent'; jobId?: never } | { kind: 'job'; jobId: number }
export type ProfileReviewKind = ProfileReviewTarget['kind']
export type ProfileReview = {
  id: number
  kind: ProfileReviewKind
  jobTitle?: string
  outcome: 'approve' | 'reject' | 'cancel' | null
  reason: string | null
  resolvedAt: string | null
}

const base = '/profile-reviews'
export const getCurrentProfileReview = (target: ProfileReviewTarget) => target.kind === 'job'
  ? post<ProfileReview | null>(`${base}/jobs/${target.jobId}`, {})
  : get<ProfileReview | null>(`${base}/current/${target.kind}`)
export const getProfileReview = (id: number) => get<ProfileReview>(`${base}/${id}`)
