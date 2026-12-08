import { get, post } from '@/utils/request'
import type {
  ChatConversation,
  ChatMessagesPage,
  ChatMessage,
  SendMessagePayload,
  ChatRole,
} from '@/types'

export function getConversations(scope: 'role' | 'legacy' = 'role'): Promise<ChatConversation[]> {
  return get<ChatConversation[]>('/chat/v2/conversations', { scope })
}

export function getMessages(
  conversation: string | { targetId: number; targetRole: ChatRole },
  before?: number,
  limit = 20,
): Promise<ChatMessagesPage> {
  return get<ChatMessagesPage>('/chat/v2/messages', { ...(typeof conversation === 'string' ? { conversationId: conversation } : conversation), before, limit })
}

export function sendMessage(payload: SendMessagePayload): Promise<ChatMessage> {
  return post<ChatMessage>('/chat/v2/messages', payload)
}

export function markRead(conversationId: string): Promise<{ ok: boolean }> {
  return post<{ ok: boolean }>('/chat/v2/read', { conversationId })
}
