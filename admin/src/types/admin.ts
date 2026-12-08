export interface AdminFilterParams {
  page?: number
  pageSize?: number
  auditStatus?: number
}

export type AuditAction = 'approve' | 'reject' | 'takedown'

export interface AuditActionPayload {
  action: AuditAction
  reason?: string
}
