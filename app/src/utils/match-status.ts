export type MatchStatus = 'live' | 'upcoming' | 'finished'

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  live: '进行中',
  upcoming: '准备中',
  finished: '已完结',
}

export const MATCH_STATUS_COLOR: Record<MatchStatus, string> = {
  live: 'primary',
  upcoming: 'warning',
  finished: 'default',
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
}

export function deriveMatchStatus(matchDateIso: string | null | undefined, now: Date = new Date()): MatchStatus {
  if (!matchDateIso) return 'upcoming'
  const d = new Date(matchDateIso)
  if (sameDay(d, now)) return 'live'
  return d.getTime() < now.getTime() ? 'finished' : 'upcoming'
}
