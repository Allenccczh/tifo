export const AGENT_SUBJECT_LABELS = { individual: '个人经纪', company: '经纪公司' }
export type AgentSubject = keyof typeof AGENT_SUBJECT_LABELS

export interface AgentCardData {
  id: number
  name: string
  subjectType: AgentSubject
  locationProvince: string
  locationCity: string
  isVerified?: boolean
  user?: { avatarUrl?: string | null }
}

export interface AgentProfile extends AgentCardData {
  nationality?: string | null
  gender?: number | null
  foundedYear?: number | null
  resources: string[]
  description?: string | null
  socialQrUrl?: string | null
  galleryUrls: string[]
}

export type OwnedAgent = AgentProfile & {
  proofFileId?: number | null
  auditStatus: number
  rejectReason?: string | null
}

export type SubmitAgent = Omit<OwnedAgent, 'id' | 'auditStatus' | 'rejectReason' | 'user' | 'isVerified'>
