import { wireKind } from '@/utils/recruitment'
import { getJobs } from '@/services/job.service'
import type { Job } from '@/types'
import type { HomeTabState, JobFilterValue } from '../home-filtering'
import { useListHook } from './useListHook'

function buildJobParams(state: HomeTabState) {
  const filters = state.filters as JobFilterValue
  return {
    pageSize: 20,
    kind:wireKind(filters.kind)||undefined,event:filters.event||undefined,squad:filters.squad||undefined,
    open:filters.open||undefined,free:filters.free||undefined,
    regions: filters.regions ?? [],
    keyword: state.keyword || undefined,
    positionIds: filters.positionIds && filters.positionIds.length ? filters.positionIds : undefined,
    salaryUnit: filters.salaryUnit || undefined,
    salaryMin: filters.salaryMin || undefined,
  }
}

export function useJobList() {
  return useListHook<Job>(buildJobParams, getJobs)
}
