import { useCallback, useRef, useState } from 'react'
import { Button, Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useLoad, useShareAppMessage, useUnload } from '@tarojs/taro'
import { Popup } from '@nutui/nutui-react-taro'
import { claimReferralReward, getReferralTasks } from '@/services/referral.service'
import { authStore, useAuthStore } from '@/stores/auth'
import { getErrorMessage } from '@/utils/error'
import { captureReferralEntryCleanup, referralSharePath, rememberReferralEntry } from '@/utils/referral'
import referralBanner from '@/assets/referral-banner.jpg'
import type { ReferralTaskStatus } from '@/types'
import './referral.scss'

const INITIAL_STATUS: ReferralTaskStatus = {
  invitedCount: 0,
  qualifiedCount: 0,
  claimedCount: 0,
  claimableCount: 0,
  rewardLimit: 10,
  tasks: { playerScore: false },
  rewards: [],
}

const isH5 = process.env.TARO_ENV === 'h5'

function formatClaimedTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function ReferralPage() {
  const [status, setStatus] = useState<ReferralTaskStatus>(INITIAL_STATUS)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [rewardPopupOpen, setRewardPopupOpen] = useState(false)
  const signedIn = useAuthStore((state) => Boolean(state.token && !state.isGuest))
  const clearEntryOnUnload = useRef<() => void>()

  const loadStatus = useCallback(async () => {
    const clearEntry = captureReferralEntryCleanup()
    clearEntryOnUnload.current = clearEntry
    setLoading(true)
    setLoadError(false)
    try {
      const result = await getReferralTasks()
      if (!Array.isArray(result.rewards)) throw new Error('活动数据版本不兼容')
      setStatus(result)
      clearEntry()
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useLoad((options) => {
    const { token, isGuest } = authStore.getState()
    rememberReferralEntry(options?.ref, Boolean(token && !isGuest))
    clearEntryOnUnload.current = captureReferralEntryCleanup()
  })

  useUnload(() => clearEntryOnUnload.current?.())

  useDidShow(() => {
    if (authStore.getState().token && !authStore.getState().isGuest) void loadStatus()
  })

  useShareAppMessage(() => ({
    title: '邀请好友加入找踢，一起连接足球圈',
    path: referralSharePath(signedIn ? authStore.getState().userId : null),
  }))

  const handleRewardAction = async () => {
    if (claiming || !status.claimableCount) return
    setClaiming(true)
    try {
      const result = await claimReferralReward()
      setStatus(result)
      setRewardPopupOpen(true)
      const partial = result.grantedCount > 0 && result.claimableCount > 0
      Taro.showToast({
        title: partial ? `已领取 ${result.grantedCount} 份，剩余 ${result.claimableCount} 份补货后可领`
          : result.grantedCount ? `已领取 ${result.grantedCount} 份` : '暂无新增奖励',
        icon: 'none',
      })
    } catch (error) {
      Taro.showToast({ title: getErrorMessage(error, '领取失败，请稍后重试'), icon: 'none' })
      await loadStatus()
    } finally {
      setClaiming(false)
    }
  }

  const copyRewardLink = async (rewardUrl: string) => {
    try {
      await Taro.setClipboardData({ data: rewardUrl })
      Taro.showToast({ title: '链接已复制，请粘贴到浏览器或微信打开', icon: 'none' })
    } catch {
      Taro.showToast({ title: '复制失败，请长按链接手动复制', icon: 'none' })
    }
  }

  const openRewardLinkInH5 = (rewardUrl: string) => {
    if (!rewardUrl || !/^https?:\/\//i.test(rewardUrl)) return
    window.open(rewardUrl, '_blank', 'noopener,noreferrer')
  }

  const copyInvite = async () => {
    const { origin, pathname } = window.location
    const data = `${origin}${pathname}#${referralSharePath(authStore.getState().userId)}`
    try {
      await Taro.setClipboardData({ data })
      Taro.showToast({ title: '邀请链接已复制', icon: 'success' })
    } catch {
      Taro.showToast({ title: '复制失败，请稍后重试', icon: 'none' })
    }
  }

  const { invitedCount, qualifiedCount, rewardLimit, claimedCount, claimableCount } = status
  const progress = Math.min(qualifiedCount, rewardLimit)
  const rewardBtnDisabled = claiming || !claimableCount
  const rules = [
    '注册并登录找踢。',
    '你的球员或球队资料评分达到 70 分，任一角色达标即可。',
    '好友通过你的邀请注册、创建球队，并亲自发布通过审核的球队招募职位。',
    `每位达标好友计 1 份奖励，同一好友只计一次，最多领取 ${rewardLimit} 份。`,
  ]

  return (
    <View className='referral-page'>
      <View className='referral-hero'>
        <Image className='referral-hero__image' src={referralBanner} mode='aspectFill' />
        <View className='referral-hero__copy'>
          <Text className='referral-hero__title'>邀请好友加入找踢</Text>
          <Text className='referral-hero__subtitle'>每位好友达标可领 1 份奖励，最多 {rewardLimit} 份</Text>
        </View>
      </View>

      {loadError ? (
        <Button className='referral-share' onClick={loadStatus}>拉新进度加载失败，点击重试</Button>
      ) : loading ? (
        <Text className='referral-feedback'>正在加载拉新进度…</Text>
      ) : <>
        <View className='referral-progress'>
          <Text className='referral-card__title'>我的拉新进度</Text>
          <View className='referral-progress__stats'>
            {[
              ['已邀请', invitedCount, '人'],
              ['已完成', qualifiedCount, '人'],
              ['已领取', claimedCount, '份'],
            ].map(([label, count, unit]) => (
              <View key={label} className='referral-progress__stat'>
                <Text>{label}</Text>
                <View><Text className='referral-progress__count'>{count}</Text> {unit}</View>
              </View>
            ))}
          </View>
          <View className='referral-progress__top'>
            <Text>奖励进度</Text>
            <Text>{progress} / {rewardLimit}</Text>
          </View>
          <View className='referral-progress__track'>
            {Array.from({ length: rewardLimit }, (_, index) => (
              <View key={index} className={`referral-progress__segment${index < progress ? ' referral-progress__segment--filled' : ''}`} />
            ))}
          </View>
        </View>

        <View className='referral-card'>
          <Text className='referral-card__title'>活动规则</Text>
          {rules.map((rule, index) => (
            <View className='referral-task' key={index}>
              <Text className='referral-task__badge'>{index + 1}</Text>
              <Text>{rule}</Text>
            </View>
          ))}
        </View>

        <View className='referral-reward'>
          <Button
            className={`referral-reward__button${rewardBtnDisabled ? ' referral-reward__button--disabled' : ''}`}
            loading={claiming}
            disabled={rewardBtnDisabled}
            onClick={handleRewardAction}
          >
            {claimedCount >= rewardLimit ? '已达奖励上限' : `领取奖励（${claimableCount} 份）`}
          </Button>
          {signedIn && !status.tasks.playerScore && progress > claimedCount && !claimableCount && (
            <Text className='referral-reward__hint'>你的球员或球队资料评分达到 70 分后即可领取</Text>
          )}
          {claimedCount > 0 && (
            <Button className='referral-reward__history' onClick={() => setRewardPopupOpen(true)}>
              查看已领取奖励（{claimedCount} 份）
            </Button>
          )}
        </View>
      </>}

      {signedIn ? (
        <Button className='referral-share' openType={isH5 ? undefined : 'share'} onClick={isH5 ? copyInvite : undefined}>邀请好友</Button>
      ) : (
        <Button className='referral-share' onClick={() => Taro.navigateTo({ url: '/pages/profile/profile' })}>注册或登录</Button>
      )}

      <Popup
        visible={rewardPopupOpen && claimedCount > 0}
        position='bottom'
        round
        closeable
        onClose={() => setRewardPopupOpen(false)}
      >
        <View className='referral-popup'>
          <Text className='referral-popup__title'>已领取奖励（{claimedCount} 份）</Text>
          <Text className='referral-popup__instructions'>复制专属链接，粘贴到浏览器或微信打开即可兑换。链接仅限本人使用。</Text>
          {status.rewards.slice().reverse().map(({ sequence, claimedAt, rewardNote, rewardUrl }) => (
            <View key={sequence} className='referral-popup__url-box'>
              <Text className='referral-popup__note'>第 {sequence} 份{rewardNote ? ` · ${rewardNote}` : ''}</Text>
              <Text className='referral-popup__time'>{formatClaimedTime(claimedAt)}</Text>
              <Text className='referral-popup__url' selectable userSelect>{rewardUrl}</Text>
              <View className='referral-popup__actions'>
                {isH5 && (
                  <Button className='referral-popup__secondary' onClick={() => openRewardLinkInH5(rewardUrl)}>前往兑换</Button>
                )}
                <Button className='referral-popup__primary' onClick={() => copyRewardLink(rewardUrl)}>复制兑换链接</Button>
              </View>
            </View>
          ))}
        </View>
      </Popup>
    </View>
  )
}
