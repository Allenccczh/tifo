import { officialApi } from '@/stores/official'
import { useCallback, useRef, useState } from 'react'
import { Button, Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useLoad, useShareAppMessage, useShareTimeline, useUnload } from '@tarojs/taro'
import { Popup } from '@nutui/nutui-react-taro'
import { claimReferralReward, getReferralTasks } from '@/services/referral.service'
import { authStore, useAuthStore } from '@/stores/auth'
import { getErrorMessage } from '@/utils/error'
import { getAvatarColor, getAvatarInitial } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import { captureReferralEntryCleanup, referralSharePath, rememberReferralEntry } from '@/utils/referral'
import referralBanner from '@/assets/referral-banner.jpg'
import assistantQr from './assistant-qr.jpg'
import shareCover from './share-cover.jpg'
import type { ReferralProgress } from '@/types'
import './referral.scss'

const INITIAL_STATUS: ReferralProgress = {
  page: 1,
  pages: 1,
  invitees: [],
  invitedCount: 0,
  qualifiedCount: 0,
  claimedCount: 0,
  claimableCount: 0,
  rewardLimit: 10,
  tasks: { playerScore: false },
  rewards: [],
}

const isH5 = process.env.TARO_ENV === 'h5'

type Invitee = ReferralProgress['invitees'][number]
const reviewLabels = { none: '未提交', pending: '审核中', rejected: '未通过', approved: '已通过' }

function inviteeStatus(friend: Invitee) {
  if (friend.qualified) return '已达标'
  if (friend.unavailable) return '不可用'
  if (!friend.teamCreated) return '待建队'
  if (!friend.jobPublished) return '待发布'
  return reviewLabels[friend.review]
}

function InviteeAvatar({ friend }: { friend: Invitee }) {
  const [failedUrl, setFailedUrl] = useState('')
  const src = resolveFileUrl(friend.avatarUrl)
  const name = friend.nickname || String(friend.number)
  if (src && src !== failedUrl) {
    return <Image className='invitee-avatar' src={src} mode='aspectFill' onError={() => setFailedUrl(src)} />
  }
  return (
    <Text className='invitee-avatar' style={{ backgroundColor: getAvatarColor(name) }}>
      {friend.nickname ? getAvatarInitial(name) : name}
    </Text>
  )
}

function InviteeSteps({ friend }: { friend: Invitee }) {
  const steps = [
    ['注册', '已注册', true],
    ['创建球队', friend.teamCreated ? '已创建' : '未创建', friend.teamCreated],
    ['本人发布招募', friend.jobPublished ? '已发布' : '未发布', friend.jobPublished],
    ['招募审核', reviewLabels[friend.review], friend.review === 'approved'],
  ] as const
  return (
    <View className='invitee-detail'>
      <View className='invitee-detail__name'>
        <InviteeAvatar friend={friend} />
        <Text>{friend.nickname && `${friend.nickname} · `}好友 {friend.number}</Text>
      </View>
      {friend.unavailable && !friend.qualified ? (
        <Text>账号已不可用，未达标</Text>
      ) : (
        <View className='invitee-detail__steps'>
          {steps.map(([label, value, done]) => (
            <View key={label} className='invitee-detail__step'>
              <Text>{label}</Text>
              <Text className={done ? 'invitee-detail__done' : 'invitee-detail__todo'}>{value}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

function formatClaimedTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function ReferralPage() {
  const [status, setStatus] = useState<ReferralProgress>(INITIAL_STATUS)
  const [selected, setSelected] = useState(1)
  const [loading, setLoading] = useState(false)
  const [failedPage, setFailedPage] = useState<number>()
  const [claiming, setClaiming] = useState(false)
  const [rewardPopupOpen, setRewardPopupOpen] = useState(false)
  const [qrPopupOpen, setQrPopupOpen] = useState(false)
  const signedIn = useAuthStore((state) => Boolean(state.token && !state.isGuest))
  const clearEntryOnUnload = useRef<() => void>()

  const loadStatus = useCallback(async (page: number, refresh = false) => {
    const clearEntry = captureReferralEntryCleanup()
    clearEntryOnUnload.current = clearEntry
    if (!refresh) setLoading(true)
    setFailedPage(undefined)
    try {
      const result = await getReferralTasks(page)
      if (!Array.isArray(result.rewards)) throw new Error('活动数据版本不兼容')
      setStatus(result)
      clearEntry()
    } catch {
      setFailedPage(page)
    } finally {
      setLoading(false)
    }
  }, [])

  const sourceNotice = useRef('')
  useLoad((options) => {
    sourceNotice.current = options?.notice || ''
    const { token, isGuest } = authStore.getState()
    rememberReferralEntry(options?.ref, Boolean(token && !isGuest))
    clearEntryOnUnload.current = captureReferralEntryCleanup()
  })

  useUnload(() => clearEntryOnUnload.current?.())

  useDidShow(() => {
    if (authStore.getState().token && !authStore.getState().isGuest) void loadStatus(status.page)
  })

  const shareContent = {
    title: '动动手指，你的星巴克【找踢】包了！',
    imageUrl: shareCover,
  }
  const shareUserId = () => (signedIn ? authStore.getState().userId : null)

  useShareAppMessage(() => ({
    ...shareContent,
    path: referralSharePath(shareUserId()),
  }))

  useShareTimeline(() => {
    const userId = shareUserId()
    return {
      ...shareContent,
      ...(userId ? { query: `ref=${userId}` } : {}),
    }
  })

  const handleRewardAction = async () => {
    if (claiming || !status.claimableCount) return
    setClaiming(true)
    try {
      const result = await claimReferralReward()
      if (result.grantedCount && sourceNotice.current && process.env.TARO_APP_LOCAL_MOCK === '1') {
        void officialApi('convert', sourceNotice.current).catch(() => {})
      }
      setStatus(current => ({ ...current, ...result }))
      setRewardPopupOpen(true)
      const partial = result.grantedCount > 0 && result.claimableCount > 0
      Taro.showToast({
        title: partial ? `已领取 ${result.grantedCount} 份，剩余 ${result.claimableCount} 份补货后可领`
          : result.grantedCount ? `已领取 ${result.grantedCount} 份` : '暂无新增奖励',
        icon: 'none',
      })
      await loadStatus(page, true)
    } catch (error) {
      Taro.showToast({ title: getErrorMessage(error, '领取失败，请稍后重试'), icon: 'none' })
      await loadStatus(status.page)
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
  const { invitees = [], page = 1, pages = 1 } = status
  const active = invitees.find(friend => friend.number === selected) ?? invitees[0]
  const progress = Math.min(qualifiedCount, rewardLimit)
  const rewardBtnDisabled = claiming || !claimableCount
  const rules = [
    '注册并登录【找踢 Find Team】小程序。',
    '球员或球队档案评分达到 70 分，任一角色达标即可。',
    <>邀请好友通过邀请链接注册、创建<Text style={{ fontWeight: 700 }}>球队</Text>，发布通过审核的招募。</>,
  ]

  return (
    <View className='referral-page'>
      <View className='referral-hero'>
        <Image className='referral-hero__image' src={referralBanner} mode='widthFix' />
      </View>

      {failedPage ? (
        <Button className='referral-share' onClick={() => loadStatus(failedPage)}>拉新进度加载失败，点击重试</Button>
      ) : loading ? (
        <Text className='referral-feedback'>正在加载拉新进度…</Text>
      ) : <>
        <View className='referral-progress'>
          <Text className='referral-card__title'>我的拉新进度</Text>
          <View className='referral-progress__stats'>
            {[
              ['已邀请', invitedCount, '人'],
              ['已完成', qualifiedCount, '人'],
              ['已领取', claimedCount, '杯'],
            ].map(([label, count, unit]) => (
              <View key={label} className='referral-progress__stat'>
                <Text>{label}</Text>
                <View><Text className='referral-progress__count'>{count}</Text> {unit}</View>
              </View>
            ))}
          </View>
          <View className='referral-progress__top'>
            <Text>星巴克⭐薅薅薅薅薅薅薅薅薅薅⭐</Text>
            <Text>{progress} / {rewardLimit}</Text>
          </View>
          <View className='referral-progress__track'>
            {Array.from({ length: rewardLimit }, (_, index) => (
              <View key={index} className={`referral-progress__segment${index < progress ? ' referral-progress__segment--filled' : ''}`} />
            ))}
          </View>
        </View>

        {active && (
          <View className='invitees'>
            <View className='invitees__header'>
              <Text className='referral-card__title'>好友进度</Text>
              {pages > 1 && (
                <View className='invitees__pages'>
                  <Button className='invitees__nav' disabled={page === 1 || claiming} onClick={() => loadStatus(page - 1)}>上一页</Button>
                  <Text>{page}/{pages}</Text>
                  <Button className='invitees__nav' disabled={page === pages || claiming} onClick={() => loadStatus(page + 1)}>下一页</Button>
                </View>
              )}
            </View>
            <View className='invitees__grid' style={{ gridTemplateColumns: `repeat(${Math.min(5, Math.max(2, invitees.length))}, minmax(0, 1fr))` }}>
              {invitees.map(friend => (
                <Button
                  key={friend.number}
                  className={`invitees__option${friend.qualified ? ' invitees__option--done' : ''}${friend === active ? ' invitees__option--active' : ''}`}
                  onClick={() => setSelected(friend.number)}
                >
                  <InviteeAvatar friend={friend} />
                  <Text className='invitees__label'>{friend.nickname || `好友${friend.number}`}</Text>
                  <Text>{inviteeStatus(friend)}</Text>
                </Button>
              ))}
            </View>
            <InviteeSteps friend={active} />
          </View>
        )}

        <View className='referral-card'>
          <Text className='referral-card__title'>活动规则</Text>
          {rules.map((rule, index) => (
            <View className='referral-task' key={index}>
              <Text className='referral-task__badge'>{index + 1}</Text>
              <Text>{rule}</Text>
            </View>
          ))}
          <View className='referral-task'>
            <Text>每位达标好友计 1 份奖励，同 1 好友只计 1 次，每人最多领取 {rewardLimit} 份。</Text>
          </View>
          <View className='referral-contact'>
            <Text className='referral-contact__text'>如有邀请记录、达标条件、奖励领取等相关疑问，欢迎联系我们。</Text>
            <Button className='referral-contact__link' onClick={() => setQrPopupOpen(true)}>
              🎧 联系找踢官方助手 ＞
            </Button>
          </View>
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

      <Popup
        visible={qrPopupOpen}
        position='center'
        round
        closeable
        onClose={() => setQrPopupOpen(false)}
      >
        <View className='referral-qr-popup'>
          <Text className='referral-popup__title'>联系找踢官方助手</Text>
          <Image className='referral-qr-popup__image' src={assistantQr} mode='widthFix' showMenuByLongpress />
          <Text className='referral-popup__instructions'>微信内可长按二维码识别添加</Text>
        </View>
      </Popup>
    </View>
  )
}
