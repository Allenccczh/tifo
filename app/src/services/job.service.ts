import { get, post, put, del } from '@/utils/request'
import type { Job, JobFilterParams, CreateJobPayload, PaginatedResult, ListResult } from '@/types'

export function getJobs(params?: JobFilterParams): Promise<PaginatedResult<Job>> {
  if (params?.regions !== undefined) return post<PaginatedResult<Job>>('/jobs/search', params)
  return get<PaginatedResult<Job>>('/jobs', params)
}

export function getJobById(id: number): Promise<Job> {
  return get<Job>(`/jobs/${id}`)
}

export function getMyJobById(id: number): Promise<Job> {
  return get<Job>(`/jobs/mine/${id}`)
}

export function createJob(payload: CreateJobPayload): Promise<Job> {
  return post<Job>('/jobs', payload)
}

export function updateJob(id: number, payload: Partial<CreateJobPayload>): Promise<Job> {
  return put<Job>(`/jobs/${id}`, payload)
}

export function closeJob(id: number): Promise<Job> {
  return post<Job>(`/jobs/${id}/close`, {})
}

export function deleteJob(id: number): Promise<{ id: number }> {
  return del<{ id: number }>(`/jobs/${id}`)
}

export function getMyJobs(teamId?: number): Promise<ListResult<Job>> {
  return get<ListResult<Job>>('/jobs/mine/list', { teamId })
}
