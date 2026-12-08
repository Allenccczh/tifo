import request from './request'
import type { PaginatedResult } from '@/types/api'
import type { Application } from '@/types/application'

export function getApplications(params?: Record<string, any>): Promise<PaginatedResult<Application>> {
  return request.get('/admin/applications', { params })
}
