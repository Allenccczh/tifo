import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { Button } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getProfileReview, type ProfileReview } from '@/services/profile-review.service'
import { authStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { clearPendingProfileReview, parseProfileReviewId, rememberProfileReview } from '@/utils/profile-review-route'
import './review-result.scss'

const editRoutes = {
  player: '/pages/profile/player/edit/onboarding/onboarding',
  team: '/pages/profile/team/form/form',
  agent: '/pages/profile/agent/form',
}
const kindLabels = { player: '球员资料审核', team: '球队资料审核', agent: '经纪人资料审核', job: '职位审核' }
const labels = { approve: '审核通过', reject: '审核未通过', cancel: '审核已取消' }

export default function ReviewResultPage() {
  const [review, setReview] = useState<ProfileReview | null>(null)
  const [error, setError] = useState('')

  useLoad(async (query) => {
    const id = parseProfileReviewId(query.id)
    if (!id) { setError('审核链接无效'); return }
    rememberProfileReview('pages/profile/review-result/review-result', query)
    const session = authStore.getState()
    if (!session.token || session.isGuest) {
      void Taro.reLaunch({ url: '/pages/profile/profile' })
      return
    }
    const epoch = getAuthSessionEpoch()
    try {
      const result = await getProfileReview(id)
      if (epoch !== getAuthSessionEpoch()) return
      clearPendingProfileReview(id)
      setReview(result)
    } catch (failure) {
      if (epoch !== getAuthSessionEpoch()) return
      clearPendingProfileReview(id)
      const unavailable = (failure as { statusCode?: number })?.statusCode === 404
      setError(unavailable ? '未找到本次审核记录' : '审核结果加载失败')
    }
  })

  const returnToProfile = () => Taro.reLaunch({ url: '/pages/profile/profile' })
  const edit = () => {
    if (review && review.kind !== 'job') void Taro.redirectTo({ url: editRoutes[review.kind] })
  }
  return (
    <View className="review-result page-container">
      {error ? <TifoEmpty title={error} description="" /> : review ? (
        <View className="review-result__summary">
          <Text>{kindLabels[review.kind]}</Text>
          {review.jobTitle && <Text>{review.jobTitle}</Text>}
          <Text className="review-result__status">{review.outcome ? labels[review.outcome] : '审核中'}</Text>
          {review.outcome === 'reject' && review.reason && <Text>{review.reason}</Text>}
          {review.resolvedAt && (
            <Text>北京时间 {new Date(Date.parse(review.resolvedAt) + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')}</Text>
          )}
        </View>
      ) : <Text>加载中…</Text>}
      {review?.outcome === 'reject' && review.kind !== 'job' && <Button type="primary" block onClick={edit}>修改资料</Button>}
      <Button fill="outline" block onClick={returnToProfile}>返回我的</Button>
    </View>
  )
}
