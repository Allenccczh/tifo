import { getPlayers } from '@/services/player.service'
import type { PlayerProfile } from '@/types'
import type { HomeTabState, PlayerFilterValue } from '../home-filtering'
import { useListHook } from './useListHook'

function buildPlayerParams(state: HomeTabState) {
  const filters = state.filters as PlayerFilterValue
  return {
    pageSize: 20,
    keyword: state.keyword || undefined,
    hukouRegions: JSON.stringify(filters.hukouRegions ?? []),
    residenceRegions: JSON.stringify(filters.residenceRegions ?? []),
    positionIds: filters.positionIds?.length ? filters.positionIds : undefined,
    matchTypes: filters.matchTypes?.length ? filters.matchTypes : undefined,
    careerStatus: filters.careerStatus || undefined,
    availabilityTypes: filters.availabilityTypes?.length ? filters.availabilityTypes : undefined,
  }
}

export function usePlayerList() {
  return useListHook<PlayerProfile>(buildPlayerParams, getPlayers)
}
