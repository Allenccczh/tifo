import type { ChatMessage, ChatMessageType } from '../types/chat'

export function createLocalChat(teams: { id: number; userId: number; teamName: string }[]) {
  const replies = [
    '周六下午三点来试训吧，记得带护腿板。',
    '这周日有场友谊赛，能来踢中场吗？',
    '收到，你的资料已经转给教练了。',
    '下周的训练安排出来后我再联系你。',
  ]
  let sequence = 0
  const rooms = teams.map(({ id, userId, teamName }, i) => {
    const conversationId = `C2Cv2_101_player_${userId}_team`
    const counterpart = { id: userId, teamId: id, role: 'team' as const, nickname: teamName,
      avatarUrl: '', isVerified: true, userType: 2, playerId: null }
    const messages: ChatMessage[] = []
    function append(content: string, mine: boolean, createdAt: number, type: ChatMessageType = 'text') {
      const message: ChatMessage = { id: ++sequence, conversationId, type, content, createdAt,
        senderId: mine ? 101 : userId, recipientId: mine ? userId : 101,
        senderRole: mine ? 'player' : 'team', recipientRole: mine ? 'team' : 'player',
        readAt: !mine && i >= 2 ? createdAt : null }
      messages.push(message)
      return message
    }
    const time = Date.now() - (i * 45 + 3) * 60000
    append(['你好，请问这周可以试训吗？', '周末我在成都，有比赛吗？', '你好，简历已经发给你了。', '下周什么时候训练？'][i], true, time - 60000)
    append(replies[i], false, time)
    return { conversationId, counterpart, messages, append }
  })

  return (method: string, path: string, params: Record<string, unknown>) => {
    if (path === '/chat/v2/conversations') {
      if (params.scope === 'legacy') return []
      return rooms.map(({ conversationId, counterpart, messages }) => ({
        conversationId, counterpart, lastMessage: messages[messages.length - 1],
        unreadCount: messages.filter(m => m.recipientId === 101 && !m.readAt).length,
      })).sort((a, b) => b.lastMessage.createdAt - a.lastMessage.createdAt)
    }
    const room = rooms.find(r => params.conversationId ? params.conversationId === r.conversationId
      : params.targetRole === 'team' && Number(params.targetId) === r.counterpart.id)
    if (!room) throw new Error('本地仅支持模拟球队会话')
    const { conversationId, counterpart, messages } = room
    if (path === '/chat/v2/read') {
      for (const m of messages) if (m.recipientId === 101 && !m.readAt) m.readAt = Date.now()
      return { ok: true }
    }
    if (path !== '/chat/v2/messages') throw new Error('未模拟此聊天操作')
    if (method === 'POST') return room.append(String(params.content), true, Date.now(), params.type as ChatMessageType)
    const history = messages.filter(m => !params.before || m.id < Number(params.before))
    const limit = Number(params.limit || 20)
    return { conversationId, counterpart, selfRole: 'player', isLegacy: false,
      messages: history.slice(-limit), hasMore: history.length > limit }
  }
}
