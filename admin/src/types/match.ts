export interface Match {
  id: number
  competitionId: number | null
  homeTeam: string | null
  awayTeam: string | null
  homeScore: number | null
  awayScore: number | null
  matchDate: string | null
  venue: string | null
  status: string | null
  createdAt: string
}
