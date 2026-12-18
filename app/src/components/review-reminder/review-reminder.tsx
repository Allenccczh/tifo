import { useEffect, useRef, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'
import { Button, Cell, Popup, Switch } from '@nutui/nutui-react-taro'
import accountIcon from '@/assets/logo/tifo-icon-white.png'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { getErrorMessage } from '@/utils/error'
import { getReminder, refreshReminder, updateReminder, type ReviewReminder } from '@/services/review-notification.service'
import './review-reminder.scss'

// 微信基础库 3.7.10 起支持。当前 Taro 版本未封装这个回调式接口。
declare const wx: {
  openOfficialAccountProfile?: (options: { username: string; success: () => void; fail: () => void }) => void
}
const officialAccountId = 'gh_8b54103b9d5b'

export default function ReviewReminderView({ settings = false }: { settings?: boolean }) {
  const userId = useAuthStore(s => s.token && !s.isGuest ? s.userId : null)
  const [state, setState] = useState<ReviewReminder>()
  const [busy, setBusy] = useState(false)
  const [guideMode, setGuideMode] = useState<'profile' | 'search' | null>(null)
  const sequence = useRef(0)
  const weapp = process.env.TARO_ENV === 'weapp'
  const showGuide = () => setGuideMode(
    typeof wx !== 'undefined' && typeof wx.openOfficialAccountProfile === 'function' ? 'profile' : 'search'
  )
  const closeGuide = () => setGuideMode(null)

  // 必须在点击回调内同步调用。打开主页成功不代表已关注，返回后再核验。
  const openProfile = () => {
    const epoch = getAuthSessionEpoch()
    const fallback = () => {
      if (epoch === getAuthSessionEpoch()) setGuideMode('search')
    }
    if (typeof wx === 'undefined' || !wx.openOfficialAccountProfile) return fallback()
    try {
      wx.openOfficialAccountProfile({ username: officialAccountId, success: closeGuide, fail: fallback })
    } catch {
      fallback()
    }
  }

  const run = async (action: () => Promise<ReviewReminder>, mode: 'load' | 'enable' | 'disable' | 'check' = 'load') => {
    const quiet = mode === 'load'
    const current = ++sequence.current
    const epoch = getAuthSessionEpoch()
    const valid = () => current === sequence.current && epoch === getAuthSessionEpoch()
    if (!quiet) setBusy(true)
    try {
      const next = await action()
      if (!valid()) return
      setState(next)
      if (!next.enabled || next.following || !next.available) closeGuide()
      else if (mode === 'enable') showGuide()
      else if (mode === 'check') Taro.showToast({ title: '暂未检测到关注，请稍后再试', icon: 'none' })
    } catch (error) {
      if (!quiet && valid()) Taro.showToast({ title: getErrorMessage(error, '请稍后重试'), icon: 'none' })
    } finally {
      if (current === sequence.current) setBusy(false)
    }
  }

  useEffect(() => {
    setState(undefined)
    closeGuide()
    if (userId) void run(async () => {
      const status = await getReminder()
      return status.available && status.enabled ? refreshReminder().catch(() => status) : status
    })
    return () => { sequence.current++ }
  }, [userId])

  useDidShow(() => {
    if (settings && state && !busy && userId) void run(state.available && state.enabled ? refreshReminder : getReminder)
  })

  const toggle = (enabled: boolean) => {
    if (busy) return
    if (enabled && !weapp) {
      Taro.showToast({ title: '请在微信小程序中开启提醒', icon: 'none' })
      return
    }
    const epoch = getAuthSessionEpoch()
    void run(async () => {
      const code = enabled ? (await Taro.login()).code : undefined
      if (epoch !== getAuthSessionEpoch()) throw new Error('请重新登录')
      return updateReminder(enabled, code)
    }, enabled ? 'enable' : 'disable')
  }

  if (!userId || !state || (!state.available && !(settings && state.enabled))) return null
  const guide = state.available && state.enabled && !state.following && (
    <>
      <View className={settings ? 'review-reminder__entry' : undefined}>
        <Button type="primary" size="small" onClick={weapp ? openProfile : showGuide}>去关注服务号</Button>
      </View>
      <Popup visible={!!guideMode} position="bottom" round onClose={closeGuide}>
        <View className="review-reminder__guide">
          <Text className="review-reminder__title">关注服务号，接收审核结果</Text>
          <View className="review-reminder__account">
            <View className="review-reminder__avatar">
              <Image className="review-reminder__icon" src={accountIcon} mode="aspectFit" />
            </View>
            <Text className="review-reminder__name">{state.name}</Text>
          </View>
          {guideMode === 'search' ? (
            <>
              <Text>暂时无法打开主页，请在微信搜索并关注</Text>
              <Button block type="primary" onClick={() => Taro.setClipboardData({ data: state.name })
                .catch(() => Taro.showToast({ title: '复制失败，请手动搜索', icon: 'none' }))}>复制服务号名称</Button>
              <Button block fill="outline" loading={busy} onClick={() => run(refreshReminder, 'check')}>我已关注，刷新状态</Button>
            </>
          ) : <Button block type="primary" onClick={openProfile}>去关注服务号</Button>}
          <Button block fill="none" onClick={closeGuide}>稍后再说</Button>
        </View>
      </Popup>
    </>
  )
  const description = !state.available ? '服务暂未开放，可关闭已保存的提醒设置'
    : state.enabled && !state.following ? '提醒设置已保存，关注服务号后生效' : undefined

  if (settings) return (
    <>
      <Cell title="审核结果微信提醒" description={description}
        extra={<Switch checked={state.enabled} disabled={busy} onChange={toggle} />} />
      {guide}
    </>
  )
  return (
    <View className="review-reminder">
      <Text className="review-reminder__title">
        {!state.enabled ? '审核结果微信提醒' : state.following ? '✓ 已开启审核结果提醒' : '还需关注服务号'}
      </Text>
      {description && <Text>{description}</Text>}
      {guide}
      {!state.enabled && <Button type="primary" size="small" loading={busy} onClick={() => toggle(true)}>开始提醒</Button>}
    </View>
  )
}
