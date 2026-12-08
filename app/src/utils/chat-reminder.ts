import { ROLE_LABELS } from '@/types/user'
import Taro from '@tarojs/taro'
import { createStore } from 'zustand'
import { authStore } from '@/stores/auth'
import { del, get, post } from './request'

type ReminderStatus = {
  mode: 'wechat'
  templateId: string
  prompted: boolean
  available: boolean
  sending: boolean
  outcome?: string | null
}
type Settings = 'eligible' | 'remembered' | 'disabled' | 'unavailable' | 'unknown'
type Decision = { attemptId: string; decision: 'accept' | 'reject'; remembered?: boolean }
type ReminderLink = { conversationId: string; role: 'player' | 'team' | 'agent' }

const supported = process.env.TARO_ENV === 'weapp'
const endpoint = '/chat/reminder'
const deviceKey = 'tifo_chat_reminder_device'
const presenceInterval = 25_000
const store = createStore<{ status: ReminderStatus | null; settings: Settings; busy: boolean }>(() => ({
  status: null, settings: 'unknown', busy: false,
}))
let pendingLink: ReminderLink | undefined
let activeUser: number | null = null
let visible = false
let sequence = 0
let deviceId: string | undefined
let refreshId = 0

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function userId() {
  const { token, isGuest, userId } = authStore.getState()
  return token && !isGuest ? userId : null
}

function reportPresence(foreground: boolean) {
  if (!userId()) return
  if (!deviceId) {
    try {
      const saved = Taro.getStorageSync(deviceKey)
      if (typeof saved?.id === 'string' && Number.isSafeInteger(saved.sequence)) {
        deviceId = saved.id
        sequence = saved.sequence
      }
    } catch {
      // A new device id can still report this session.
    }
    deviceId ??= newId()
  }
  sequence += 1
  try { Taro.setStorageSync(deviceKey, { id: deviceId, sequence }) } catch { /* storage unavailable */ }
  void post(`${endpoint}/presence?renewable=1`, { deviceId, sequence, foreground }).catch(() => {})
}

function decisionKey(uid: number, templateId: string) {
  return `tifo_chat_reminder_decision_${uid}_${templateId}`
}

function pendingDecision(uid: number, templateId: string): Decision | undefined {
  try {
    const saved = Taro.getStorageSync(decisionKey(uid, templateId))
    if (typeof saved?.attemptId === 'string' && (saved.decision === 'accept' || saved.decision === 'reject')) return saved
  } catch {
    // The API can still record a new decision.
  }
}

async function readSettings(status: ReminderStatus): Promise<Settings> {
  try {
    const { subscriptionsSetting: settings } = await Taro.getSetting({ withSubscriptions: true })
    if (settings?.mainSwitch === false) return 'disabled'
    const template = settings?.itemSettings?.[status.templateId]
    if (template === 'reject') return 'disabled'
    if (template === 'ban') return 'unavailable'
    if (template === 'accept') return 'remembered'
    return settings ? 'eligible' : 'unknown'
  } catch {
    return 'unknown'
  }
}

async function saveDecision(uid: number, status: ReminderStatus, decision: Decision) {
  try {
    const { code } = await Taro.login()
    if (userId() !== uid) return
    const updated = await post<ReminderStatus>(`${endpoint}/decision`, { ...decision, code })
    if (userId() !== uid) return
    store.setState({ status: updated })
    try { Taro.removeStorageSync(decisionKey(uid, status.templateId)) } catch { /* storage unavailable */ }
  } catch {
    if (userId() === uid) Taro.showToast({ title: '订阅结果待同步', icon: 'none' })
  }
}

export async function refreshChatReminder() {
  const uid = supported && userId()
  if (!uid) return
  const id = ++refreshId
  try {
    const result = await get<ReminderStatus | { mode: 'off' }>(endpoint)
    if (id !== refreshId || userId() !== uid) return
    if (result.mode === 'off') {
      store.setState({ status: null, settings: 'unknown' })
      return
    }
    const settings = await readSettings(result)
    if (id !== refreshId || userId() !== uid) return
    if (store.getState().busy) return
    store.setState({ status: result, settings })
    const pending = pendingDecision(uid, result.templateId)
    if (pending) {
      store.setState({ busy: true })
      try { await saveDecision(uid, result, pending) } finally {
        if (userId() === uid) store.setState({ busy: false })
      }
    } else if (result.available && settings === 'disabled') {
      await cancelChatReminder()
    }
  } catch {
    // Browsing chat remains available when reminder status cannot be loaded.
  }
}

export function setChatReminderVisibility(foreground: boolean) {
  if (!supported || visible === foreground) return
  visible = foreground
  reportPresence(foreground)
  if (foreground) void refreshChatReminder()
}

export function watchChatReminderAccount() {
  if (!supported) return () => {}
  const sync = () => {
    const uid = userId()
    if (uid === activeUser) return
    activeUser = uid
    refreshId += 1
    store.setState({ status: null, settings: 'unknown', busy: false })
    if (visible && uid) {
      reportPresence(true)
      void refreshChatReminder()
    }
    if (uid && pendingLink) Taro.nextTick(openPendingChatReminder)
  }
  const unsubscribe = authStore.subscribe(sync)
  sync()
  const heartbeat = setInterval(() => {
    if (visible) reportPresence(true)
  }, presenceInterval)
  return () => {
    clearInterval(heartbeat)
    unsubscribe()
  }
}

export async function cancelChatReminder() {
  const uid = supported && userId()
  const status = store.getState().status
  if (!uid || !status) return
  const updated = await del<ReminderStatus>(endpoint)
  if (userId() === uid) {
    refreshId += 1
    store.setState({ status: updated })
    try { Taro.removeStorageSync(decisionKey(uid, status.templateId)) } catch { /* storage unavailable */ }
  }
}

export async function manageChatReminder() {
  const { status, settings } = store.getState()
  if (!status || settings === 'unavailable') {
    await Taro.showToast({ title: '私聊提醒暂不可用', icon: 'none' })
    return
  }
  if (!status.available || settings === 'disabled') {
    await requestChatReminder()
    return
  }
  const { confirm } = await Taro.showModal({
    title: '已订阅 1 次提醒',
    content: '退出或切到后台后收到新私聊时，微信会提醒你。',
    confirmText: '关闭提醒',
    cancelText: '保留提醒',
  })
  if (confirm) await cancelChatReminder()
}

export function shouldPromptChatReminder() {
  const { status, settings, busy } = store.getState()
  const uid = supported && userId()
  if (!uid || !status || busy || status.available || status.sending || pendingDecision(uid, status.templateId)) return false
  const used = status.outcome === 'sent' || status.outcome === 'unconfirmed' || status.outcome === 'rejected'
  return (settings === 'eligible' && !status.prompted) || (used && (settings === 'eligible' || settings === 'remembered'))
}

export async function requestChatReminder() {
  const uid = supported && userId()
  const { status, settings, busy } = store.getState()
  if (!uid || !status || busy || status.sending) return
  if (settings === 'disabled') {
    try {
      await Taro.openSetting()
      await refreshChatReminder()
    } catch { /* the user can still read their messages */ }
    return
  }
  if (status.available) return
  refreshId += 1
  store.setState({ busy: true })
  try {
    const pending = pendingDecision(uid, status.templateId)
    if (pending) {
      await saveDecision(uid, status, pending)
      return
    }
    // Taro's shared type also includes entityIds, which WeChat does not use.
    const options = { tmplIds: [status.templateId] } as Parameters<typeof Taro.requestSubscribeMessage>[0]
    const decision = (await Taro.requestSubscribeMessage(options))[status.templateId]
    if (userId() !== uid) return
    if (decision !== 'accept' && decision !== 'reject') {
      Taro.showToast({ title: '微信订阅暂不可用', icon: 'none' })
      return
    }
    const entry = { decision, attemptId: newId(), remembered: settings === 'remembered' }
    try { Taro.setStorageSync(decisionKey(uid, status.templateId), entry) } catch { /* storage unavailable */ }
    await saveDecision(uid, status, entry)
  } catch {
    if (userId() === uid) Taro.showToast({ title: '暂时无法调起订阅', icon: 'none' })
  } finally {
    if (userId() === uid) {
      store.setState({ busy: false })
      void refreshChatReminder()
    }
  }
}

export function rememberChatReminder(query?: { reminder?: string; role?: string }) {
  if (!query?.reminder || (query.role !== 'player' && query.role !== 'team' && query.role !== 'agent')) return
  try {
    const conversationId = decodeURIComponent(query.reminder)
    if (/^C2Cv2_[1-9]\d*_(player|team|agent)_[1-9]\d*_(player|team|agent)$/.test(conversationId)) {
      pendingLink = { conversationId, role: query.role }
    }
  } catch { /* invalid route parameters */ }
}

export async function openPendingChatReminder() {
  const uid = userId()
  if (!pendingLink || !uid) return
  const { conversationId, role } = pendingLink
  pendingLink = undefined
  const [, first, firstRole, second, secondRole] = conversationId.split('_')
  if (!(String(uid) === first && role === firstRole) && !(String(uid) === second && role === secondRole)) {
    Taro.showToast({ title: '当前账号无法打开该会话', icon: 'none' })
    return
  }
  try {
    const { activeRole, roles, activateRole } = authStore.getState()
    if (activeRole !== role) {
      if (!roles.includes(role)) throw new Error('role unavailable')
      const { confirm } = await Taro.showModal({
        title: '切换聊天身份',
        content: `切换为${ROLE_LABELS[role]}身份查看私聊？`,
      })
      if (!confirm || userId() !== uid) return
      await activateRole(role)
    }
    if (userId() === uid) await Taro.navigateTo({
      url: `/pages/chat/room/room?conversationID=${encodeURIComponent(conversationId)}`,
    })
  } catch {
    if (userId() === uid) Taro.showToast({ title: '暂时无法打开该会话', icon: 'none' })
  }
}
