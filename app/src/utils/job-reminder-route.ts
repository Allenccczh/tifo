import Taro from '@tarojs/taro'

const detailPath = '/pages/home/job-detail/detail'
let pendingId: number | undefined

export function rememberJobReminder(path: string, query?: Record<string, unknown>) {
  if (`/${path.replace(/^\//, '')}` !== detailPath || query?.fromReminder !== '1') return
  const id = Number(query.id)
  if (Number.isInteger(id) && id > 0 && id <= 0xffffffff) pendingId = id
}

export function clearJobReminder(id: number) {
  if (pendingId === id) pendingId = undefined
}

export function resumeJobReminder() {
  if (!pendingId) return false
  const url = `${detailPath}?id=${pendingId}&fromReminder=1`
  pendingId = undefined
  Taro.nextTick(() => { void Taro.redirectTo({ url }) })
  return true
}
