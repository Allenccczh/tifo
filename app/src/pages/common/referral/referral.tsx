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
  tasks: { registered: false, playerScore: false, invitedUser: false },
  completedCount: 0,
  total: 3,
  canClaim: false,
  claimed: false,
  claimedAt: null,
  rewardUrl: null,
  rewardNote: null,
}

const TASKS = [
  { key: 'registered', title: '完成注册登录', description: '登录找踢，开启你的足球身份' },
  { key: 'playerScore', title: '资料评分达到 70 分', description: '球队或球员资料，任一角色达标即可' },
  { key: 'invitedUser', title: '邀请好友完成球队招募', description: '你直接邀请注册的好友创建球队，并亲自发布一个通过后台审核的招募职位' },
] as const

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
      setStatus(await getReferralTasks())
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
    if (status.claimed && status.rewardUrl) {
      setRewardPopupOpen(true)
      return
    }
    if (claiming || !status.canClaim) return
    setClaiming(true)
    try {
      const result = await claimReferralReward()
      setStatus((current) => ({
        ...current,
        claimed: true,
        canClaim: false,
        claimedAt: result.claimedAt,
        rewardUrl: result.rewardUrl,
        rewardNote: result.rewardNote,
      }))
      setRewardPopupOpen(true)
      Taro.showToast({ title: '领取成功', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: getErrorMessage(error, '领取失败，请稍后重试'), icon: 'none' })
      await loadStatus()
    } finally {
      setClaiming(false)
    }
  }

  const copyRewardLink = async () => {
    if (!status.rewardUrl) return
    try {
      await Taro.setClipboardData({ data: status.rewardUrl })
      Taro.showToast({ title: '链接已复制，请粘贴到浏览器或微信打开', icon: 'none' })
    } catch {
      Taro.showToast({ title: '复制失败，请长按链接手动复制', icon: 'none' })
    }
  }

  const openRewardLinkInH5 = () => {
    if (!status.rewardUrl || !/^https?:\/\//i.test(status.rewardUrl)) return
    window.open(status.rewardUrl, '_blank', 'noopener,noreferrer')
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

  const hasClaimedLink = Boolean(status.claimed && status.rewardUrl)
  const rewardBtnDisabled = !hasClaimedLink && (claiming || !status.canClaim)
  const claimedTimeText = formatClaimedTime(status.claimedAt)

  return (
    <View className='referral-page'>
      <View className='referral-hero'>
        <Image className='referral-hero__image' src={referralBanner} mode='aspectFill' />
        <View className='referral-hero__copy'>
          <Text className='referral-hero__title'>邀请好友加入找踢</Text>
          <Text className='referral-hero__subtitle'>完成 3 项任务即可领取奖励</Text>
        </View>
      </View>

      {loadError ? (
        <Button className='referral-share' onClick={loadStatus}>任务状态加载失败，点击重试</Button>
      ) : loading ? (
        <Text className='referral-feedback'>正在加载任务进度…</Text>
      ) : <>
        <View className='referral-progress'>
          <View className='referral-progress__top'>
            <Text>任务进度</Text>
            <Text>{status.completedCount}/{status.total}</Text>
          </View>
          <View className='referral-progress__track'>
            <View className='referral-progress__value' style={{ width: `${status.completedCount / status.total * 100}%` }} />
          </View>
        </View>

        <View className='referral-card'>
          <Text className='referral-card__title'>拉新任务</Text>
          {TASKS.map((task, index) => {
            const completed = status.tasks[task.key]
            return (
              <View className='referral-task' key={task.key}>
                <View className={`referral-task__badge${completed ? ' referral-task__badge--done' : ''}`}>
                  {completed ? '✓' : index + 1}
                </View>
                <View className='referral-task__copy'>
                  <Text className='referral-task__title'>{task.title}</Text>
                  <Text className='referral-task__description'>{task.description}</Text>
                </View>
                <Text className={`referral-task__status${completed ? ' referral-task__status--done' : ''}`}>
                  {completed ? '已完成' : '未完成'}
                </Text>
              </View>
            )
          })}
        </View>

        <View className='referral-reward'>
          <Button
            className={`referral-reward__button${rewardBtnDisabled ? ' referral-reward__button--disabled' : ''}`}
            loading={claiming}
            disabled={rewardBtnDisabled}
            onClick={handleRewardAction}
          >
            {hasClaimedLink ? '打开兑换券领取界面' : '领取奖励'}
          </Button>
          {hasClaimedLink && (
            <Text className='referral-reward__hint'>已发放专属兑换券链接，可随时反复点击查看</Text>
          )}
        </View>
      </>}

      {signedIn ? (
        <Button className='referral-share' openType={isH5 ? undefined : 'share'} onClick={isH5 ? copyInvite : undefined}>邀请好友</Button>
      ) : (
        <Button className='referral-share' onClick={() => Taro.navigateTo({ url: '/pages/profile/profile' })}>注册或登录</Button>
      )}

      <Popup
        visible={rewardPopupOpen && hasClaimedLink}
        position='bottom'
        round
        closeable
        onClose={() => setRewardPopupOpen(false)}
      >
        <View className='referral-popup'>
          <Text className='referral-popup__title'>专属兑换券已发放</Text>
          {status.rewardNote && (
            <Text className='referral-popup__note'>{status.rewardNote}</Text>
          )}
          {claimedTimeText && (
            <Text className='referral-popup__time'>领取时间：{claimedTimeText}</Text>
          )}

          <View className='referral-popup__url-box'>
            <Text className='referral-popup__url-label'>专属兑换链接</Text>
            <Text className='referral-popup__url' selectable userSelect>{status.rewardUrl}</Text>
          </View>

          <View className='referral-popup__steps'>
            <Text className='referral-popup__step'>1. 复制上方专属兑换链接（仅限本人使用，可随时在此页重开查看）</Text>
            <Text className='referral-popup__step'>2. 粘贴至手机浏览器或微信聊天窗口打开，即可领取对应兑换券</Text>
          </View>

          {isH5 && (
            <Button className='referral-popup__primary' onClick={openRewardLinkInH5}>
              立即前往领取兑换券
            </Button>
          )}
          <Button
            className={isH5 ? 'referral-popup__secondary' : 'referral-popup__primary'}
            onClick={copyRewardLink}
          >
            复制兑换链接
          </Button>
        </View>
      </Popup>
    </View>
  )
}
