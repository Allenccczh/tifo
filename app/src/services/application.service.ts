import { get, post, put, del } from '@/utils/request'
import type { Application, CreateApplicationPayload, ListResult } from '@/types'

export function createApplication(payload: CreateApplicationPayload): Promise<Application> {
  return post<Application>('/applications', payload)
}

export function getMyApplications(): Promise<ListResult<Application>> {
  return get<ListResult<Application>>('/applications/mine')
}

export function getApplicationsUnreadCount(): Promise<{ count: number }> {
  return get<{ count: number }>('/applications/mine/unread-count')
}

export function getApplicationsByJob(jobId: number): Promise<ListResult<Application>> {
  return get<ListResult<Application>>(`/applications/by-job/${jobId}`)
}

export function decideApplication(id: number, action: 'accept' | 'reject', reason?: string): Promise<Application> {
  return put<Application>(`/applications/${id}/decide`, { action, reason })
}

export function withdrawApplication(id: number): Promise<{ id: number }> {
  return del<{ id: number }>(`/applications/${id}`)
}
