import Taro from '@tarojs/taro'
import { get, post, uploadRecord } from '@/utils/request'
import { ensureServerConfig, getApiBaseUrl, isServerConfigReady } from '@/utils/server-config'
import { authStore } from '@/stores/auth'
import type { AgentCardData, AgentProfile, AgentSubject, OwnedAgent, SubmitAgent } from '@/types/agent'
import type { ListResult } from '@/types'

type AgentQuery = { page?: number; pageSize?: number; keyword?: string; province?: string; city?: string; subjectType?: AgentSubject }

export const getAgents = (query: AgentQuery) => get<ListResult<AgentCardData>>('/agents', query)
export const getAgentById = (id: number) => get<AgentProfile>(`/agents/${id}`)
export const getMyAgent = () => get<OwnedAgent>('/agents/me')
export const submitAgent = (profile: SubmitAgent) => post<OwnedAgent>('/agents/me/submit', profile)
export const cancelAgentReview = () => post('/agents/me/cancel-review')

export async function uploadAgentProof(path: string) {
  const { id } = await uploadRecord(path, 'agent_company_proof')
  if (!id) throw new Error('证明图片上传失败')
  return id
}

export async function previewAgentProof(id: number) {
  if (!isServerConfigReady()) await ensureServerConfig()
  const url = `${getApiBaseUrl()}/files/agent-proofs/${id}`
  const header = { Authorization: `Bearer ${authStore.getState().token}` }
  if (process.env.TARO_ENV === 'h5') {
    const response = await fetch(url, { headers: header })
    if (!response.ok) throw new Error('证明图片加载失败')
    const image = URL.createObjectURL(await response.blob())
    try { await Taro.previewImage({ urls: [image] }) } finally { setTimeout(() => URL.revokeObjectURL(image), 60000) }
    return
  }
  const response = await Taro.downloadFile({ url, header })
  if (response.statusCode !== 200) throw new Error('证明图片加载失败')
  await Taro.previewImage({ urls: [response.tempFilePath] })
}
