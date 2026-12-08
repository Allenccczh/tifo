import request from './request'
import { useAuthStore } from '@/stores/auth'
import type { AuditAction } from '@/types/admin'

export const AGENT_SUBJECT_LABELS = { individual: '个人经纪', company: '经纪公司' }

export interface AgentReview {
  id: number
  userId: number
  isVerified: boolean
  name: string
  subjectType: keyof typeof AGENT_SUBJECT_LABELS
  nationality: string | null
  gender: number | null
  foundedYear: number | null
  locationProvince: string
  locationCity: string
  resources: string[]
  description: string | null
  socialQrUrl: string | null
  galleryUrls: string[]
  proofFileId: number | null
  auditStatus: number
  takedownReviewPending: boolean
  rejectReason: string | null
  updatedAt: string
}

export const getAgents = (params: { page: number; pageSize: number; auditStatus?: number }): Promise<{ items: AgentReview[]; total: number }> =>
  request.get('/admin/agents', { params })
export const getAgentDetail = (id: number): Promise<AgentReview> => request.get(`/admin/agents/${id}`)
export const auditAgent = (id: number, data: { action: AuditAction; reason?: string; updatedAt: string }) =>
  request.post(`/admin/agents/${id}/audit`, data)

export async function getAgentProof(id: number) {
  const token = useAuthStore.getState().token
  const response = await fetch(`/api/v1/files/agent-proofs/${id}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error('证明图片加载失败')
  return URL.createObjectURL(await response.blob())
}
