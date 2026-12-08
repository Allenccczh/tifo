import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/utils/request', () => ({ get: vi.fn(), post: vi.fn() }))
import { get, post } from '@/utils/request'
import { getConversations, getMessages, sendMessage, markRead } from './chat.service'

describe('role chat protocol', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('uses role scope by default and requests legacy history explicitly', async () => {
    await getConversations()
    expect(get).toHaveBeenLastCalledWith('/chat/v2/conversations', { scope: 'role' })
    await getConversations('legacy')
    expect(get).toHaveBeenLastCalledWith('/chat/v2/conversations', { scope: 'legacy' })
  })

  it('lets the server resolve a target identity and paginates by the returned conversation id', async () => {
    await getMessages({ targetId: 7, targetRole: 'team' })
    expect(get).toHaveBeenLastCalledWith('/chat/v2/messages', { targetId: 7, targetRole: 'team', before: undefined, limit: 20 })
    await getMessages('C2Cv2_3_player_7_team', 12)
    expect(get).toHaveBeenLastCalledWith('/chat/v2/messages', { conversationId: 'C2Cv2_3_player_7_team', before: 12, limit: 20 })
  })

  it('sends an explicit target role and marks only a v2 conversation read', async () => {
    const payload = { targetId: 7, targetRole: 'player' as const, type: 'text' as const, content: 'hi' }
    await sendMessage(payload)
    expect(post).toHaveBeenLastCalledWith('/chat/v2/messages', payload)
    await markRead('C2Cv2_3_team_7_player')
    expect(post).toHaveBeenLastCalledWith('/chat/v2/read', { conversationId: 'C2Cv2_3_team_7_player' })
  })
})
