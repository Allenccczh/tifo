/** Discovery activity uses Beijing calendar days and a rolling 72-hour window. */
export function getActivityLabel(lastActiveAt?: string | null, now = Date.now()): string {
  if (!lastActiveAt) return ''
  const activeAt = Date.parse(lastActiveAt)
  if (!Number.isFinite(activeAt) || activeAt > now) return ''
  const beijingDay = (time: number) => Math.floor((time + 8 * 3600000) / 86400000)
  if (beijingDay(activeAt) === beijingDay(now)) return '今日活跃'
  return now - activeAt <= 72 * 3600000 ? '最近活跃' : ''
}

/** Format a Unix-milliseconds timestamp to HH:MM */
export function formatTime(tsMs: number): string {
  const d = new Date(tsMs)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function dayDiff(d: Date, now: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.floor((today.getTime() - msgDay.getTime()) / 86400000)
}

/** Format a Unix-seconds timestamp for conversation list display */
export function formatConvTime(tsSeconds: number): string {
  if (!tsSeconds) return ''
  const d = new Date(tsSeconds * 1000)
  const now = new Date()
  const diff = dayDiff(d, now)

  if (diff === 0) return formatTime(d.getTime())
  if (diff < 7) {
    const days = ['日', '一', '二', '三', '四', '五', '六']
    return `周${days[d.getDay()]}`
  }
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}/${d.getDate()}`
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

/** Returns a human-readable date label for a message timestamp (Unix seconds) */
export function getDateLabel(tsSeconds: number): string {
  const d = new Date(tsSeconds * 1000)
  const now = new Date()
  const diff = dayDiff(d, now)

  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日`
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}
