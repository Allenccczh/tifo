import { get } from '@/utils/request'
import type { Match, ListResult } from '@/types'

export function getMatchesByTeamName(name: string): Promise<ListResult<Match>> {
  return get(`/matches/by-team-name`, { name })
}

export function getMatchesByTeamId(teamId: number): Promise<ListResult<Match>> {
  return get(`/matches/by-team/${teamId}`)
}

export function getMatchById(id: number): Promise<Match> {
  return get(`/matches/${id}`)
}
