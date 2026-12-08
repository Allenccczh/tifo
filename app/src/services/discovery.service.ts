import { get, post } from '@/utils/request'
import type { AgentCardData, AgentSubject } from '@/types/agent'
import type { PlayerRegionFilter } from '@/types/player'
import type { TeamCardData } from '@/types/team'

export type DiscoveryCard = { type: 'team'; profile: TeamCardData } | { type: 'agent'; profile: AgentCardData }

type DiscoveryQuery = {
  keyword?: string
  province?: string
  city?: string
  regions?: PlayerRegionFilter[]
  registrationTypes?: string[]
  agentSubjectTypes?: AgentSubject[]
  cursor?: string
}

type DiscoveryPage = { items: DiscoveryCard[]; nextCursor: string | null }

export function getDiscoveryCards({ page: _page, ...query }: DiscoveryQuery & { page?: number }): Promise<DiscoveryPage> {
  if (query.regions !== undefined) return post<DiscoveryPage>('/discovery/teams-agents/search', query)
  return get<DiscoveryPage>('/discovery/teams-agents', query)
}
