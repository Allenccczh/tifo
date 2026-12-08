import { getDiscoveryCards, type DiscoveryCard } from '@/services/discovery.service'
import { AGENT_SUBJECT_LABELS, type AgentSubject } from '@/types/agent'
import type { HomeTabState, TeamFilterValue } from '../home-filtering'
import { useListHook } from './useListHook'

function buildTeamAgentParams({ keyword, filters }: HomeTabState) {
  const { registrationTypes: subjects = [], regions = [] } = filters as TeamFilterValue
  const agentSubjects = Object.keys(AGENT_SUBJECT_LABELS) as AgentSubject[]
  return {
    keyword,
    regions,
    registrationTypes: subjects.filter(subject => !agentSubjects.includes(subject as AgentSubject)),
    agentSubjectTypes: agentSubjects.filter(subject => subjects.includes(subject)),
  }
}

export function useTeamAgentList() {
  return useListHook<DiscoveryCard>(buildTeamAgentParams, getDiscoveryCards)
}
