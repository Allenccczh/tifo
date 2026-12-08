import { getJobs } from '@/services/job.service'
import type { Job } from '@/types'
import type { JobReminderFilters } from '@/types/job'
import type { HomeTabState, JobFilterValue } from '../home-filtering'
import { useListHook } from './useListHook'

export function buildJobFilters(state: HomeTabState): JobReminderFilters {
  const filters = state.filters as JobFilterValue
  return {
    keyword: state.keyword || undefined,
    positionIds: filters.positionIds && filters.positionIds.length ? filters.positionIds : undefined,
    salaryUnit: filters.salaryUnit || undefined,
    salaryMin: filters.salaryMin,
  }
}

export function useJobList() {
  return useListHook<Job>(buildJobParams, getJobs)
}

function buildJobParams(state: HomeTabState) {
  return { ...buildJobFilters(state), pageSize: 20, regions: (state.filters as JobFilterValue).regions ?? [] }
}
