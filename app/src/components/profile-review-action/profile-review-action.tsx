import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Button } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { getCurrentProfileReview, type ProfileReview, type ProfileReviewTarget } from '@/services/profile-review.service'
import { profileReviewRoute } from '@/utils/profile-review-route'

export default function ProfileReviewAction({ kind, jobId }: ProfileReviewTarget) {
  const userId = useAuthStore((state) => state.token && !state.isGuest ? state.userId : null)
  const [review, setReview] = useState<ProfileReview | null>(null)
  useEffect(() => {
    setReview(null)
    if (!userId) return
    let active = true
    const epoch = getAuthSessionEpoch()
    void getCurrentProfileReview(kind === 'job' ? { kind, jobId } : { kind }).then((next) => {
      if (!active || epoch !== getAuthSessionEpoch() || !next?.outcome) return
      if (kind === 'job') void Taro.redirectTo({ url: profileReviewRoute(next.id) })
      else setReview(next)
    }).catch(() => { /* The submission confirmation remains available. */ })
    return () => { active = false }
  }, [kind, jobId, userId])

  if (!userId || !review || review.kind !== kind) return null
  return (
    <Button size="small" onClick={() => Taro.navigateTo({ url: profileReviewRoute(review.id) })}>
      {review.outcome === 'cancel' ? '查看本次状态' : '查看审核结果'}
    </Button>
  )
}
