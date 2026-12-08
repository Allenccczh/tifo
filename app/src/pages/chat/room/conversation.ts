import type { ChatMessage } from '@/types'
import type { ResumePayload } from '@/components/resume-message-card/resume-message-card'

// Show a date separator when two adjacent messages fall on different days.
export function needsDateSeparator(prev: ChatMessage | null, curr: ChatMessage): boolean {
  if (!prev) return true
  const prevDay = new Date(prev.createdAt)
  const currDay = new Date(curr.createdAt)
  return prevDay.getFullYear() !== currDay.getFullYear()
    || prevDay.getMonth() !== currDay.getMonth()
    || prevDay.getDate() !== currDay.getDate()
}

// Reconstruct a ResumePayload from a resume/status message.
export function parseResumePayload(msg: ChatMessage): ResumePayload | null {
  if (msg.type !== 'resume_link' && msg.type !== 'status_image') return null
  try {
    const data = JSON.parse(msg.content || '{}')
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null
    const validId = (id: unknown) => typeof id === 'number' && Number.isInteger(id) && id > 0
    if (data.templateId !== undefined && !validId(data.templateId)) return null
    const template = data.templateId === undefined ? {} : { templateId: data.templateId }
    if (data.teamId !== undefined) {
      if (msg.type !== 'status_image' || !validId(data.teamId) || data.playerId !== undefined) return null
      return { type: 'status_image', teamId: data.teamId, ...template, statusImageUrl: data.statusImageUrl }
    }
    if (!validId(data.playerId)) return null
    return { type: msg.type, playerId: data.playerId, jobId: data.jobId, ...template, statusImageUrl: data.statusImageUrl }
  } catch {
    return null
  }
}

export function mergeMessages(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(prev.map((m) => [m.id, m]))
  for (const m of incoming) {
    const current = byId.get(m.id)
    byId.set(m.id, {
      ...current,
      ...m,
      readAt: m.readAt ?? current?.readAt ?? null,
    })
  }
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

export function getLastSelfMessageId(messages: ChatMessage[], userId: number | null): number | null {
  if (userId == null) return null
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].senderId === userId) return messages[i].id
  }
  return null
}
