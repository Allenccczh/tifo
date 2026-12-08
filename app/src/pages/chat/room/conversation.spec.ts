import { describe, it, expect } from 'vitest'
import {
  needsDateSeparator,
  parseResumePayload,
  mergeMessages,
  getLastSelfMessageId,
} from './conversation'
import type { ChatMessage } from '@/types'

function msg(partial: Partial<ChatMessage>): ChatMessage {
  return {
    id: 0,
    conversationId: 'C2C1_2',
    senderId: 1,
    recipientId: 2,
    senderRole: 'player',
    recipientRole: 'team',
    type: 'text',
    content: '',
    readAt: null,
    createdAt: 0,
    ...partial,
  }
}

describe('needsDateSeparator', () => {
  it('is true when there is no previous message', () => {
    expect(needsDateSeparator(null, msg({ createdAt: Date.UTC(2024, 0, 1) }))).toBe(true)
  })
  it('is true when the messages fall on different days', () => {
    const prev = msg({ createdAt: Date.UTC(2024, 0, 1, 23) })
    const curr = msg({ createdAt: Date.UTC(2024, 0, 2, 0) })
    expect(needsDateSeparator(prev, curr)).toBe(true)
  })
  it('is false when the messages fall on the same day', () => {
    const prev = msg({ createdAt: Date.UTC(2024, 0, 1, 1) })
    const curr = msg({ createdAt: Date.UTC(2024, 0, 1, 23) })
    expect(needsDateSeparator(prev, curr)).toBe(false)
  })
})

describe('parseResumePayload', () => {
  it('returns null for non-resume message types', () => {
    expect(parseResumePayload(msg({ type: 'text' }))).toBeNull()
  })
  it('parses a resume_link payload', () => {
    const m = msg({ type: 'resume_link', content: JSON.stringify({ playerId: 3, jobId: 7 }) })
    expect(parseResumePayload(m)).toEqual({ type: 'resume_link', playerId: 3, jobId: 7, statusImageUrl: undefined })
  })
  it('returns null when the content is invalid JSON', () => {
    expect(parseResumePayload(msg({ type: 'status_image', content: '{bad' }))).toBeNull()
  })

  it('parses a team status card without a player id', () => {
    expect(parseResumePayload(msg({ type: 'status_image', content: JSON.stringify({ teamId: 9 }) })))
      .toEqual({ type: 'status_image', teamId: 9, statusImageUrl: undefined })
  })

  it.each([null, [], {}, { teamId: '9' }, { teamId: 0 }, { teamId: 1.5 }, { teamId: 9, playerId: 3 }])('rejects malformed or ambiguous profile identities %j', (payload) => {
    expect(parseResumePayload(msg({ type: 'status_image', content: JSON.stringify(payload) }))).toBeNull()
  })

  it('does not treat a team as a player resume', () => {
    expect(parseResumePayload(msg({ type: 'resume_link', content: JSON.stringify({ teamId: 9 }) }))).toBeNull()
  })

  it('preserves historical player images', () => {
    expect(parseResumePayload(msg({ type: 'status_image', content: JSON.stringify({ playerId: 3, statusImageUrl: '/uploads/card.png' }) })))
      .toEqual({ type: 'status_image', playerId: 3, jobId: undefined, statusImageUrl: '/uploads/card.png' })
  })
})

describe('mergeMessages', () => {
  it('dedupes by id and sorts ascending', () => {
    const prev = [msg({ id: 2 }), msg({ id: 1 })]
    const incoming = [msg({ id: 2 }), msg({ id: 3 })]
    expect(mergeMessages(prev, incoming).map((m) => m.id)).toEqual([1, 2, 3])
  })

  it('updates an existing message with its persisted read state', () => {
    const prev = [msg({ id: 1, readAt: null })]
    const incoming = [msg({ id: 1, readAt: 2000 })]
    expect(mergeMessages(prev, incoming)[0].readAt).toBe(2000)
  })

  it('does not let a stale unread response overwrite a read message', () => {
    const prev = [msg({ id: 1, readAt: 2000 })]
    const incoming = [msg({ id: 1, readAt: null })]
    expect(mergeMessages(prev, incoming)[0].readAt).toBe(2000)
  })
})

describe('getLastSelfMessageId', () => {
  it('returns the last message sent by the current user across all message types', () => {
    const messages = [
      msg({ id: 1, senderId: 3, type: 'text' }),
      msg({ id: 2, senderId: 7, type: 'text' }),
      msg({ id: 3, senderId: 3, type: 'resume_link' }),
      msg({ id: 4, senderId: 7, type: 'status_image' }),
    ]
    expect(getLastSelfMessageId(messages, 3)).toBe(3)
  })

  it('returns null when the user has not sent a loaded message', () => {
    expect(getLastSelfMessageId([msg({ id: 1, senderId: 7 })], 3)).toBeNull()
    expect(getLastSelfMessageId([], null)).toBeNull()
  })
})


describe('status card template identity', () => {
  it('preserves the selected template in a player message', () => {
    expect(parseResumePayload({ type: 'status_image', content: JSON.stringify({ playerId: 7, templateId: 3 }) } as ChatMessage)).toMatchObject({ playerId: 7, templateId: 3 })
  })
  it('rejects an invalid template instead of rendering the default', () => {
    expect(parseResumePayload({ type: 'status_image', content: JSON.stringify({ playerId: 7, templateId: -1 }) } as ChatMessage)).toBeNull()
  })
})
