import request from './request'
import type { PaginatedResult } from '@/types/api'
import type { Job } from '@/types/job'

export function getJobs(params?: Record<string, any>): Promise<PaginatedResult<Job>> {
  return request.get('/admin/jobs', { params })
}

export function getJobDetail(id: number): Promise<Job> {
  return request.get(`/admin/jobs/${id}`)
}

export function createJob(data: Record<string, any>) {
  return request.post('/admin/jobs', data)
}

export function editJob(id: number, data: Record<string, any>) {
  return request.put(`/admin/jobs/${id}`, data)
}

export function deleteJob(id: number) {
  return request.delete(`/admin/jobs/${id}`)
}

export function auditJob(id: number, action: 'approve' | 'reject', reason?: string) {
  return request.post(`/admin/jobs/${id}/audit`, { action, reason })
}
