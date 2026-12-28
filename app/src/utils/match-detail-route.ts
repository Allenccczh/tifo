const path = '/pages/home/match-detail/detail'

export function positiveMatchId(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return undefined
  const id = Number(value)
  return id <= 0xffffffff ? id : undefined
}

export const matchDetailRoute = (id: number, teamId?: number, fromTeam = false) =>
  `${path}?id=${id}${teamId ? `&teamId=${teamId}` : ''}${fromTeam ? '&fromTeam=1' : ''}`
