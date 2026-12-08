export const AUDIT_STATUS_MAP: Record<number, string> = {
  0: '待审核',
  1: '已通过',
  2: '已驳回',
  3: '已下架',
}

export const AUDIT_STATUS_COLOR: Record<number, string> = {
  0: 'processing',
  1: 'success',
  2: 'error',
  3: 'default',
}

export const profileAuditLabel = (profile: { auditStatus: number; takedownReviewPending?: boolean }) =>
  profile.auditStatus === 3 && profile.takedownReviewPending ? '已下架 · 待审核' : AUDIT_STATUS_MAP[profile.auditStatus]

export const USER_TYPE_MAP: Record<number, string> = {
  0: '未选择',
  1: '球员',
  2: '球队',
  9: '管理员',
}

export const FILE_PURPOSE_MAP: Record<string, string> = {
  avatar: '头像',
  logo: '队徽',
  ad_banner: '广告位',
  business_license: '营业执照',
  social_qr: '社交二维码',
  contract_proof: '合同证明',
}

export const MATCH_STATUS_MAP: Record<string, string> = {
  upcoming: '即将开始',
  ongoing: '进行中',
  finished: '已结束',
  cancelled: '已取消',
}

export const JOB_STATUS_MAP: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  closed: '已关闭',
}

export const AD_BANNER_LINK_TYPE_MAP: Record<string, string> = {
  none: '无跳转',
  external: '外链',
  job: '职位',
  team: '球队',
  page: '站内页面',
}

export const CAREER_CATEGORY_MAP: Record<string, string> = {
  professional: '职业',
  semi_professional: '半职业',
  amateur: '业余',
  campus: '校园',
  youth: '青训',
  national: '国字号',
}

export const TACTICAL_ROLE_GROUP_MAP: Record<string, string> = {
  goalkeeper: '守门员',
  defender: '后卫',
  midfielder: '中场',
  forward: '前锋',
}

export const COMPETITION_TYPE_MAP: Record<string, string> = {
  league: '联赛',
  cup: '杯赛',
}

export const COMPETITION_LEVEL_MAP: Record<string, string> = {
  national: '全国',
  provincial: '省级',
  city: '市级',
  district: '区县级',
  township: '街道乡镇级',
  brand: '品牌赛',
}

export const FILE_TYPE_CATEGORY_MAP: Record<string, string> = {
  image: '图片',
  video: '视频',
  audio: '音频',
  application: '文档',
  text: '文本',
}

export function fileTypeLabel(mime?: string | null): string {
  if (!mime) return '-'
  const [category, sub] = mime.split('/')
  if (!category) return mime
  const label = FILE_TYPE_CATEGORY_MAP[category] ?? mime
  return sub ? `${label} (${sub})` : label
}

export function formatCareer(c: {
  category?: string | null
  teamName?: string | null
  startDate?: string | null
  endDate?: string | null
  appearances?: number | null
  honors?: string | null
}): string {
  const cat = c.category ? CAREER_CATEGORY_MAP[c.category] ?? c.category : ''
  const team = c.teamName ?? '未知球队'
  const start = c.startDate?.slice(0, 10) ?? '?'
  const end = c.endDate?.slice(0, 10) ?? '至今'
  const parts = [cat && `[${cat}]`, team, `(${start} ~ ${end})`].filter(Boolean)
  if (c.appearances != null) parts.push(`出场 ${c.appearances} 场`)
  if (c.honors) parts.push(c.honors)
  return parts.join(' · ')
}
