import { useCallback, useEffect, useRef, useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { useAuthStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import {
  getTeamMatchReminder, saveTeamMatchDecision, switchTeamMatchReminder, cancelTeamMatchReminder,
  type TeamMatchReminderDecision, type TeamMatchReminderStatus,
} from '@/services/team-match-reminder.service'

const supported = process.env.TARO_ENV === 'weapp'

export function useTeamMatchReminder(teamId?: number, teamName?: string) {
  const userId = useAuthStore((state) => state.token && !state.isGuest ? state.userId : null)
  const [status, setStatus] = useState<TeamMatchReminderStatus>({ enabled: false })
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const generation = useRef(0)

  const refresh = useCallback(async () => {
    if (!supported || !userId || !teamId || locked.current) return
    const version = ++generation.current
    const epoch = getAuthSessionEpoch()
    try {
      const next = await getTeamMatchReminder()
      if (epoch === getAuthSessionEpoch() && version === generation.current) setStatus(next)
    } catch {
      // Keep rendering the match list if subscription status cannot be loaded.
    }
  }, [teamId, userId])

  useEffect(() => {
    setConfirming(false)
    setStatus({ enabled: false })
    void refresh()
    return () => { generation.current++ }
  }, [refresh])
  useDidShow(() => { void refresh() })

  if (!supported || !userId || !teamId || !status.enabled) return null
  const { templateId, available, sending } = status
  const storageKey = `team-match-reminder:${userId}:${templateId}:${teamId}`
  const currentTeam = status.teamId === teamId
  const label = sending ? '提醒发送中' : available
    ? currentTeam ? '已订阅 1 次提醒' : '改订这支球队'
    : '订阅赛事'

  async function run(operation: (epoch: number) => Promise<void>) {
    if (locked.current) return
    locked.current = true
    generation.current++
    setBusy(true)
    const epoch = getAuthSessionEpoch()
    try {
      await operation(epoch)
    } catch (error) {
      if (epoch === getAuthSessionEpoch()) void Taro.showToast({
        title: error instanceof Error ? error.message : '操作未完成，请重试', icon: 'none',
      })
    } finally {
      locked.current = false
      setBusy(false)
      void refresh()
    }
  }

  const subscribe = () => run(async (epoch) => {
    let pending = Taro.getStorageSync<TeamMatchReminderDecision | ''>(storageKey)
    if (!pending) {
      const response = await Taro.requestSubscribeMessage({ tmplIds: [templateId] } as Parameters<typeof Taro.requestSubscribeMessage>[0])
      if (epoch !== getAuthSessionEpoch()) return
      const decision = response[templateId]
      if (decision !== 'accept' && decision !== 'reject') {
        void Taro.showToast({ title: '请在微信设置中允许订阅消息', icon: 'none' })
        return
      }
      pending = {
        attemptId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2).padEnd(10, '0')}`,
        templateId, teamId, decision,
      }
      Taro.setStorageSync(storageKey, pending)
    }
    const { code } = await Taro.login()
    if (epoch !== getAuthSessionEpoch()) return
    const next = await saveTeamMatchDecision({ ...pending, code })
    Taro.removeStorageSync(storageKey)
    if (epoch !== getAuthSessionEpoch()) return
    setStatus(next)
    setConfirming(false)
    if (pending.decision === 'reject') void Taro.showToast({ title: '已记录本次选择', icon: 'none' })
  })

  const open = () => {
    if (!available) {
      setConfirming(true)
      return
    }
    return run(async (epoch) => {
      const choice = await (currentTeam ? Taro.showModal({
        title: '已订阅 1 次提醒', content: teamName, confirmText: '取消提醒', cancelText: '保留',
      }) : Taro.showModal({
        title: '改订这支球队',
        content: `把「${status.teamName || '原球队'}」的这次提醒改为「${teamName || '这支球队'}」？`,
        confirmText: '确认更换',
      }))
      if (!choice.confirm || epoch !== getAuthSessionEpoch()) return
      const next = await (currentTeam ? cancelTeamMatchReminder(teamId) : switchTeamMatchReminder(teamId))
      if (epoch === getAuthSessionEpoch()) setStatus(next)
    })
  }

  return { label, busy: busy || sending, confirming, open, subscribe, close: () => !busy && setConfirming(false) }
}
