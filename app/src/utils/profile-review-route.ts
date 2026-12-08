import Taro from '@tarojs/taro'

const page = '/pages/profile/review-result/review-result'
let pendingId: number | undefined

export const profileReviewRoute = (id: number) => `${page}?id=${id}`
export const jobReviewSubmissionRoute = (id: number) => `/pages/profile/team/job-result/job-result?id=${id}`

export function parseProfileReviewId(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return undefined
  const id = Number(value)
  return id <= 0xffffffff ? id : undefined
}

export function rememberProfileReview(path: string, query?: Record<string, unknown>) {
  if (`/${path.replace(/^\//, '')}` === page) pendingId = parseProfileReviewId(query?.id)
}

export function clearPendingProfileReview(id: number) {
  if (pendingId === id) pendingId = undefined
}

export function resumeProfileReview() {
  if (!pendingId) return false
  const url = profileReviewRoute(pendingId)
  pendingId = undefined
  Taro.nextTick(() => { void Taro.redirectTo({ url }) })
  return true
}
