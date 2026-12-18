import { useEffect, useRef, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { OfficialAccount, Text, View } from '@tarojs/components'
import { Button, Cell, Popup, Switch } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { getErrorMessage } from '@/utils/error'
import { getReminder, refreshReminder, updateReminder, type ReviewReminder } from '@/services/review-notification.service'
import './review-reminder.scss'

export default function ReviewReminderView({ settings = false }: { settings?: boolean }) {
  const userId = useAuthStore(s => s.token && !s.isGuest ? s.userId : null)
  const [state, setState] = useState<ReviewReminder>()
  const [busy, setBusy] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [nativeFailed, setNativeFailed] = useState(false)
  const sequence = useRef(0)
  const weapp = process.env.TARO_ENV === 'weapp'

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
      if (!next.enabled || next.following || !next.available) setGuideOpen(false)
      else if (mode === 'enable') setGuideOpen(true)
      else if (mode === 'check') Taro.showToast({ title: '暂未检测到关注，请稍后再试', icon: 'none' })
    } catch (error) {
      if (!quiet && valid()) Taro.showToast({ title: getErrorMessage(error, '请稍后重试'), icon: 'none' })
    } finally {
      if (current === sequence.current) setBusy(false)
    }
  }

  useEffect(() => {
    setState(undefined)
    setGuideOpen(false)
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
        <Button type="primary" size="small" onClick={() => setGuideOpen(true)}>去关注服务号</Button>
      </View>
      <Popup visible={guideOpen} position="bottom" round onClose={() => setGuideOpen(false)}>
        <View className="review-reminder__guide">
          <Text className="review-reminder__title">关注服务号，接收审核结果</Text>
          <Text>提醒设置已保存，关注后即可收到微信通知。</Text>
          {guideOpen && weapp && !nativeFailed && <OfficialAccount onError={() => setNativeFailed(true)} />}
          <View className="review-reminder__search">
            <Text>请在微信搜索并关注</Text>
            <Text className="review-reminder__name">{state.name}</Text>
            <Button size="small" fill="outline" onClick={() => Taro.setClipboardData({ data: state.name })
              .catch(() => Taro.showToast({ title: '复制失败，请手动搜索', icon: 'none' }))}>复制服务号名称</Button>
          </View>
          <Button block type="primary" loading={busy} onClick={() => run(refreshReminder, 'check')}>我已关注，刷新状态</Button>
          <Button block fill="none" onClick={() => setGuideOpen(false)}>稍后再说</Button>
        </View>
      </Popup>
    </>
  )
  const description = !state.available ? '服务暂未开放，可关闭已保存的提醒设置'
    : !state.enabled ? '关注服务号后，可接收所有角色的审核结果'
    : state.following ? '审核通过或未通过，服务号都会通知你'
    : '提醒设置已保存，关注服务号后生效'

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
      <Text>{description}</Text>
      {guide}
      {!state.enabled && <Button type="primary" size="small" loading={busy} onClick={() => toggle(true)}>开启审核结果提醒</Button>}
    </View>
  )
}
