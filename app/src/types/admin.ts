export interface AdminFilterParams {
  page?: number
  pageSize?: number
  auditStatus?: number // 0=pending, 1=approved, 2=rejected, 3=taken down
}

export interface AuditActionPayload {
  action: 'approve' | 'reject'
  reason?: string
}

export type AuditedProfile<T> = T & { takedownReviewPending?: boolean }
