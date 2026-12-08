import { useCallback, useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { Button } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import {
  getCurrentProfileReview, recordProfileReviewDecision,
  type ProfileReview, type ProfileReviewDecision, type ProfileReviewTarget,
} from '@/services/profile-review.service'
import { profileReviewRoute } from '@/utils/profile-review-route'

const canRequestSubscription = process.env.TARO_ENV === 'weapp'

export default function ProfileReviewAction({ kind, jobId, compact = false }: ProfileReviewTarget & { compact?: boolean }) {
  const userId = useAuthStore((state) => state.token && !state.isGuest ? state.userId : null)
  const [review, setReview] = useState<ProfileReview | null>(null)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    if (!userId || locked.current) return
    const version = ++generation.current
    const epoch = getAuthSessionEpoch()
    try {
      const next = await getCurrentProfileReview(kind === 'job' ? { kind, jobId } : { kind })
      if (version === generation.current && epoch === getAuthSessionEpoch()) {
        setReview(next)
        if (kind === 'job' && next?.outcome) void Taro.redirectTo({ url: profileReviewRoute(next.id) })
      }
    } catch {
      // Existing profile and submit flows remain available if status cannot be refreshed.
    }
  }, [kind, jobId, userId])

  useEffect(() => {
    setReview(null)
    void refresh()
    return () => { generation.current++ }
  }, [refresh])
  async function subscribe() {
    if (!userId || !review?.templateId || review.outcome || review.subscribed || locked.current) return
    const { id, templateId } = review
    const epoch = getAuthSessionEpoch()
    const storageKey = `profile-review:${userId}:${id}:${templateId}`
    generation.current++
    locked.current = true
    setBusy(true)
    let resolved = false
    try {
      let pending = Taro.getStorageSync<ProfileReviewDecision | ''>(storageKey)
      if (!pending) {
        const response = await Taro.requestSubscribeMessage({ tmplIds: [templateId] } as Parameters<typeof Taro.requestSubscribeMessage>[0])
        if (epoch !== getAuthSessionEpoch()) return
        const decision = response[templateId]
        if (decision !== 'accept' && decision !== 'reject') {
          void Taro.showToast({ title: '请在微信设置中允许订阅消息', icon: 'none' })
          return
        }
        pending = {
          attemptId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2).padEnd(12, '0')}`,
          templateId, decision,
        }
        Taro.setStorageSync(storageKey, pending)
      }
      const { code } = await Taro.login()
      if (epoch !== getAuthSessionEpoch()) return
      const next = await recordProfileReviewDecision(id, { ...pending, code })
      Taro.removeStorageSync(storageKey)
      if (epoch !== getAuthSessionEpoch()) return
      setReview(next)
      resolved = !!next.outcome
      if (resolved) {
        const url = profileReviewRoute(id)
        if (kind === 'job') void Taro.redirectTo({ url })
        else void Taro.navigateTo({ url })
      } else if (pending.decision === 'reject') void Taro.showToast({ title: '已记录本次选择', icon: 'none' })
    } catch {
      if (epoch === getAuthSessionEpoch()) void Taro.showToast({ title: '订阅未完成，请重试', icon: 'none' })
    } finally {
      locked.current = false
      setBusy(false)
      if (!resolved) void refresh()
    }
  }

  if (!userId || !review || review.kind !== kind) return null
  if (review.outcome) {
    return (
      <View onClick={(event) => event.stopPropagation()}>
        <Button size="small" fill="none" onClick={() => Taro.navigateTo({ url: profileReviewRoute(review.id) })}>
          {review.outcome === 'cancel' ? '查看本次状态' : '查看审核结果'}
        </Button>
      </View>
    )
  }
  if (!canRequestSubscription || !review.templateId) return null
  return (
    <View onClick={(event) => event.stopPropagation()} style={{ display: 'flex', justifyContent: 'center' }}>
      {review.subscribed ? <Text>已订阅本次结果</Text> : (
        <Button type="primary" size={compact ? 'mini' : 'small'} disabled={busy} loading={busy} onClick={subscribe}>
          {compact ? '订阅结果' : '订阅审核结果'}
        </Button>
      )}
    </View>
  )
}
