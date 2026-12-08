import request from './request'
import type { PaginatedResult } from '@/types/api'

export function getFiles(params?: Record<string, any>): Promise<PaginatedResult<any>> {
  return request.get('/admin/files', { params })
}

export function restoreFiles(fileRecordId?: number) {
  return request.post('/admin/files/restore', null, {
    params: fileRecordId ? { fileRecordId } : undefined,
  })
}
