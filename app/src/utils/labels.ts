export const COMPETITION_TYPE_LABELS: Record<string, string> = {
  professional: '职业',
  amateur: '业余',
  campus: '校园',
}

export const AUDIT_LABELS = ['待审核', '已通过', '已驳回', '已下架']

export const adminAuditLabel = (profile: { auditStatus: number; takedownReviewPending?: boolean }) =>
  profile.auditStatus === 3 && profile.takedownReviewPending ? '已下架 · 待审核' : AUDIT_LABELS[profile.auditStatus]

// Shared raw option values — used by both edit forms and filter panels
export const CAREER_STATUS_VALUES = ['现役', '前职业', '业余'] as const
export const AVAILABILITY_TYPE_VALUES = ['全职', '周末', '短期', '接受异地'] as const
export const REGISTRATION_TYPE_VALUES = ['行政区域主体', '俱乐部主体', '民间组织', '学校'] as const
/** Business-entity subject, merged into the registration-subject options (formerly the standalone hasBusinessEntity field). */
export const BUSINESS_ENTITY_TYPE = '工商主体'
/** Merged registration-subject options: base registration types + business entity. */
export const REGISTRATION_SUBJECT_VALUES = [...REGISTRATION_TYPE_VALUES, BUSINESS_ENTITY_TYPE] as const

/** Build {label, value} pairs from raw string values */
export function toLabelValue<T extends string>(values: readonly T[]) {
  return values.map((v) => ({ label: v, value: v }))
}

// Image upload constraints — mirror server `file.service.ts`
// (allowedTypes = jpeg/jpg/png/webp/gif, UPLOAD_MAX_SIZE default 10485760 = 10MB).
export const UPLOAD_MAX_SIZE_MB = 10
export const UPLOAD_FORMAT_HINT = `支持 JPG/PNG/WEBP/GIF，单张 ≤ ${UPLOAD_MAX_SIZE_MB}MB`
