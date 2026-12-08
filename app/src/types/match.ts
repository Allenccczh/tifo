export interface Match {
  id: number
  competition: string
  competitionType: string
  homeTeam: string
  homeTeamShort: string
  homeTeamLogo?: string
  awayTeam: string
  awayTeamShort: string
  awayTeamLogo?: string
  homeScore?: number
  awayScore?: number
  matchDate: string
  matchTime: string
  venue: string
  city: string
  status: string // '未开始' | '进行中' | '已结束'
  round?: string
  highlight?: string
  createdAt: string
}

