import { useCallback, useEffect, useRef, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { Button, Popup } from '@nutui/nutui-react-taro'
import {
  cancelJobReminder, getJobReminder, recordJobReminder, updateJobReminder,
  type JobReminderDecision, type JobReminderState,
} from '@/services/job-reminder.service'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import type { Position } from '@/types'
import type { JobReminderFilters } from '@/types/job'
import './job-reminder-bar.scss'

const supported = process.env.TARO_ENV === 'weapp'
const salaryUnits = { match: '每场', month: '每月', season: '每季' }

function filterRows(filters: JobReminderFilters, positions: Position[]) {
  return [
    { label: '地区', value: [...new Set([filters.province, filters.city].filter(Boolean))].join(' · ') },
    { label: '场上位置', value: filters.positionIds?.map((id) => positions.find((position) => position.id === id)?.name ?? '已选位置').join('、') },
    { label: '薪资', value: [
      filters.salaryUnit && salaryUnits[filters.salaryUnit],
      filters.salaryMin != null && `${filters.salaryMin} 元起`,
    ].filter(Boolean).join(' · ') },
    { label: '关键词', value: filters.keyword },
  ]
}

export default function JobReminderBar({ filters, positions }: { filters: JobReminderFilters; positions: Position[] }) {
  const userId = useAuthStore((state) => !state.isGuest && state.token &&
    (state.roles.includes('player') || state.userType === 1) ? state.userId : null)
  const [status, setStatus] = useState<JobReminderState>({ mode: 'off' })
  const [pending, setPending] = useState<JobReminderDecision | null>(null)
  const [sheet, setSheet] = useState<{ mode: 'subscribe' | 'manage' | 'update'; filters: JobReminderFilters } | null>(null)
  const [busy, setBusy] = useState(false)
  const action = useRef(false)
  const refreshVersion = useRef(0)
  const refresh = useCallback(async () => {
    if (!supported || !userId || action.current) return
    const version = ++refreshVersion.current
    const epoch = getAuthSessionEpoch()
    try {
      const next = await getJobReminder()
      if (epoch !== getAuthSessionEpoch() || version !== refreshVersion.current) return
      setStatus(next)
      setPending(next.mode === 'off' ? null : Taro.getStorageSync(`job-reminder:${userId}:${next.templateId}`) || null)
    } catch {
      // Keep the last known state during a temporary network failure.
    }
  }, [userId])

  useEffect(() => {
    setStatus({ mode: 'off' })
    setPending(null)
    setSheet(null)
    void refresh()
    return () => { refreshVersion.current++ }
  }, [refresh])
  useDidShow(() => { void refresh() })

  if (!supported || !userId || status.mode === 'off') return null
  const storageKey = `job-reminder:${userId}:${status.templateId}`
  const savedFilters = (status.available || status.sending) ? status.filters : null
  const summary = filterRows(savedFilters ?? filters, positions).map(({ value }) => value).filter(Boolean).join(' · ')

  async function run(operation: () => Promise<void>) {
    if (action.current) return
    action.current = true
    refreshVersion.current++
    setBusy(true)
    try {
      await operation()
    } catch {
      await Taro.showToast({ title: '操作未完成，请重试', icon: 'none' })
    } finally {
      action.current = false
      setBusy(false)
      void refresh()
    }
  }

  async function confirmSubscription(templateId: string) {
    if (!sheet) return
    const epoch = getAuthSessionEpoch()
    let decision = pending
    if (!decision) {
      let answer
      try {
        answer = await Taro.requestSubscribeMessage({ tmplIds: [templateId] } as Parameters<typeof Taro.requestSubscribeMessage>[0])
      } catch {
        await Taro.showToast({ title: '微信订阅暂不可用，请检查订阅设置', icon: 'none' })
        return
      }
      const result = answer[templateId]
      if (result !== 'accept' && result !== 'reject') {
        await Taro.showToast({ title: '请在微信设置中允许订阅消息', icon: 'none' })
        return
      }
      if (epoch !== getAuthSessionEpoch()) return
      decision = {
        attemptId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2).padEnd(10, '0')}`,
        templateId, decision: result, filters: sheet.filters,
      }
      Taro.setStorageSync(storageKey, decision)
      setPending(decision)
    }
    const { code } = await Taro.login()
    if (epoch !== getAuthSessionEpoch()) return
    const next = await recordJobReminder({ ...decision, code })
    Taro.removeStorageSync(storageKey)
    if (epoch !== getAuthSessionEpoch()) return
    setStatus(next)
    setPending(null)
    setSheet(null)
    const accepted = decision.decision === 'accept'
    await Taro.showToast({
      title: accepted && next.mode !== 'off' && next.available ? '已订阅 1 次提醒' : accepted ? '订阅状态已更新' : '已记录本次选择',
      icon: 'none',
    })
  }

  function changeSubscription(operation: () => Promise<JobReminderState>) {
    const epoch = getAuthSessionEpoch()
    void run(async () => {
      const next = await operation()
      if (epoch !== getAuthSessionEpoch()) return
      setStatus(next)
      setSheet(null)
    })
  }

  function openSheet() {
    if (pending) return setSheet({ mode: 'subscribe', filters: pending.filters })
    if (savedFilters) return setSheet({ mode: 'manage', filters: savedFilters })
    setSheet({ mode: 'subscribe', filters })
  }

  return (
    <>
      <View className="job-reminder-bar">
        <View className="job-reminder-bar__summary">
          <Text className="job-reminder-bar__title">{status.sending ? '提醒发送中' : status.available ? '已订阅 1 次提醒' : '当前筛选'}</Text>
          <Text className="job-reminder-bar__conditions">{summary || '全部职位'}</Text>
        </View>
        <Button type="primary" size="small" onClick={openSheet}>
          {pending ? '继续保存' : savedFilters ? '查看条件' : '订阅新职位'}
        </Button>
      </View>

      <Popup visible={!!sheet} position="bottom" round lockScroll onClose={() => !busy && setSheet(null)}>
        {sheet && (
          <View className="job-reminder-sheet">
            <Text className="job-reminder-sheet__title">
              {sheet.mode === 'manage' ? '已订阅的职位条件' : sheet.mode === 'update' ? '确认更新订阅条件' : '订阅符合条件的新职位'}
            </Text>
            <View className="job-reminder-sheet__rows">
              {filterRows(sheet.filters, positions).map(({ label, value }) => (
                <View className="job-reminder-sheet__row" key={label}>
                  <Text>{label}</Text><Text>{value || '不限'}</Text>
                </View>
              ))}
            </View>
            {sheet.mode === 'manage' ? (
              <>
                <Button type="primary" block disabled={busy || status.sending} onClick={() => {
                  const { province, city } = sheet.filters
                  setSheet({ mode: 'update', filters: { ...filters, province, city } })
                }}>更新为当前筛选</Button>
                <Button fill="none" block disabled={busy || status.sending} onClick={() => changeSubscription(cancelJobReminder)}>取消提醒</Button>
              </>
            ) : (
              <>
                <Button type="primary" block disabled={busy} onClick={() => {
                  if (sheet.mode === 'update') changeSubscription(() => updateJobReminder(sheet.filters))
                  else void run(() => confirmSubscription(status.templateId))
                }}>
                  {sheet.mode === 'update' ? '确认更新' : pending ? '继续保存' : '确认并订阅'}
                </Button>
                <Button fill="none" block disabled={busy} onClick={() => setSheet(null)}>{sheet.mode === 'update' ? '返回' : '暂不订阅'}</Button>
              </>
            )}
          </View>
        )}
      </Popup>
    </>
  )
}
