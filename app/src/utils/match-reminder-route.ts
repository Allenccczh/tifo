import Taro from '@tarojs/taro'

const path = '/pages/home/match-detail/detail'
let pendingUrl: string | undefined

export function positiveMatchId(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return undefined
  const id = Number(value)
  return id <= 0xffffffff ? id : undefined
}

export const matchReminderRoute = (id: number, teamId?: number, fromTeam = false) =>
  `${path}?id=${id}${teamId ? `&teamId=${teamId}` : ''}${fromTeam ? '&fromTeam=1' : ''}`

export function rememberMatchReminder(route: string, query?: Record<string, unknown>) {
  if (`/${route.replace(/^\//, '')}` !== path) return
  const id = positiveMatchId(query?.id)
  pendingUrl = id ? matchReminderRoute(id, positiveMatchId(query?.teamId)) : undefined
}

export function resumeMatchReminder() {
  if (!pendingUrl) return false
  const url = pendingUrl
  pendingUrl = undefined
  Taro.nextTick(() => { void Taro.redirectTo({ url }) })
  return true
}
