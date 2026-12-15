import { useEffect, useRef, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { OfficialAccount, Text, View } from '@tarojs/components'
import { Button, Cell, Switch } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { getErrorMessage } from '@/utils/error'
import { getReminder, refreshReminder, updateReminder, type ReviewReminder } from '@/services/review-notification.service'
import './review-reminder.scss'

export default function ReviewReminderView({ settings = false }: { settings?: boolean }) {
  const userId = useAuthStore(s => s.token && !s.isGuest ? s.userId : null)
  const [state, setState] = useState<ReviewReminder>()
  const [busy, setBusy] = useState(false)
  const [nativeFailed, setNativeFailed] = useState(false)
  const sequence = useRef(0)
  const weapp = process.env.TARO_ENV === 'weapp'

  const run = async (action: () => Promise<ReviewReminder>, quiet = false) => {
    const current = ++sequence.current
    const epoch = getAuthSessionEpoch()
    const valid = () => current === sequence.current && epoch === getAuthSessionEpoch()
    if (!quiet) setBusy(true)
    try {
      const next = await action()
      if (valid()) setState(next)
    } catch (error) {
      if (!quiet && valid()) Taro.showToast({ title: getErrorMessage(error, '请稍后重试'), icon: 'none' })
    } finally {
      if (current === sequence.current) setBusy(false)
    }
  }

  useEffect(() => {
    setState(undefined)
    if (userId) void run(async () => {
      const status = await getReminder()
      return status.available && status.enabled ? refreshReminder().catch(() => status) : status
    }, true)
    return () => { sequence.current++ }
  }, [userId])

  useDidShow(() => {
    if (settings && state && !busy && userId) void run(state.available && state.enabled ? refreshReminder : getReminder, true)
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
    })
  }

  if (!userId || !state || (!state.available && !(settings && state.enabled))) return null
  const guide = state.available && state.enabled && !state.following && (
    <View className="review-reminder__guide">
      {weapp && !nativeFailed && <OfficialAccount onError={() => setNativeFailed(true)} />}
      <Text>请在微信搜索并关注服务号「{state.name}」，关注后返回小程序即可。</Text>
      <Button size="small" fill="outline" loading={busy} onClick={() => run(refreshReminder)}>刷新关注状态</Button>
    </View>
  )
  const description = !state.available ? '服务暂未开放，可关闭已保存的提醒设置'
    : !state.enabled ? '通过服务号接收球员、球队和经纪人的资料审核结果'
    : state.following ? '审核通过或未通过时，服务号「' + state.name + '」会通知你'
    : '关注服务号后即可接收审核结果'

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
        {!state.enabled ? '审核结果微信提醒' : state.following ? '✓ 已开启审核结果提醒' : '关注服务号，接收审核结果'}
      </Text>
      {guide || <Text>{description}</Text>}
      {!state.enabled && <Button type="primary" size="small" loading={busy} onClick={() => toggle(true)}>开启审核结果提醒</Button>}
    </View>
  )
}
