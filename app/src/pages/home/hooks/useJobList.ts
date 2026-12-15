import { getJobs } from '@/services/job.service'
import type { Job } from '@/types'
import type { HomeTabState, JobFilterValue } from '../home-filtering'
import { useListHook } from './useListHook'

function buildJobParams(state: HomeTabState) {
  const filters = state.filters as JobFilterValue
  return {
    pageSize: 20,
    regions: filters.regions ?? [],
    keyword: state.keyword || undefined,
    positionIds: filters.positionIds && filters.positionIds.length ? filters.positionIds : undefined,
    salaryUnit: filters.salaryUnit || undefined,
    salaryMin: filters.salaryMin,
  }
}

export function useJobList() {
  return useListHook<Job>(buildJobParams, getJobs)
}
