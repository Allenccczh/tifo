import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatConversation } from '@/types'

let showPage: () => Promise<void>
let loadPage: (options: { scope?: string }) => void
let epoch = 0
const listeners = new Set<() => void>()
const getConversations = vi.fn()
const setFromConversations = vi.fn()
vi.mock('@tarojs/taro', () => ({
  default: { setNavigationBarTitle: vi.fn(), navigateTo: vi.fn(), navigateBack: vi.fn() },
  useDidShow: (callback: typeof showPage) => { showPage = callback },
  useLoad: (callback: typeof loadPage) => { loadPage = callback },
}))
vi.mock('@/stores/auth-session', () => ({
  getAuthSessionEpoch: () => epoch,
  onAuthSessionChange: (callback: () => void) => { listeners.add(callback); return () => listeners.delete(callback) },
}))
vi.mock('@/stores/auth', () => ({ authStore: { getState: () => ({ token: 'token', isGuest: false }) } }))
vi.mock('@/services/chat.service', () => ({ getConversations: (...args: unknown[]) => getConversations(...args) }))
vi.mock('@/stores/unread', () => ({ unreadStore: { getState: () => ({ setFromConversations }) } }))
vi.mock('@/utils/chat-socket', () => ({ chatSocket: { subscribe: () => () => {}, onConnect: () => () => {} } }))
vi.mock('@/utils/guestGuard', () => ({ useGuestGuard: () => ({ checkGuest: async () => false }) }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: () => '' }))
vi.mock('@/components/app-tabbar/app-tabbar', () => ({ default: () => null }))
vi.mock('@/components/tifo-empty/tifo-empty', () => ({ default: ({ description }: { description: string }) => <span>{description}</span> }))
vi.mock('@nutui/nutui-react-taro', () => ({
  Avatar: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  Badge: ({ value }: { value: number }) => <span>{value}</span>,
  Tag: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  Button: ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => <button onClick={onClick}>{children}</button>,
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('role conversation list', async () => {
  const { default: List } = await import('./list')
  let root: Root
  let container: HTMLDivElement
  const conversation = (name: string): ChatConversation => ({
    conversationId: 'C2Cv2_3_player_7_team',
    counterpart: { id: 7, role: 'team', nickname: name, avatarUrl: '', isVerified: false, userType: 2, playerId: null, teamId: 8 },
    unreadCount: 2,
    lastMessage: { id: 1, conversationId: 'C2Cv2_3_player_7_team', senderId: 7, recipientId: 3, senderRole: 'team', recipientRole: 'player', type: 'text', content: 'hello', readAt: null, createdAt: 1 },
  })
  beforeEach(() => {
    epoch = 0
    getConversations.mockReset().mockResolvedValue([conversation('当前角色对象')])
    setFromConversations.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  const open = async (scope?: string) => {
    await act(async () => root.render(<List />))
    await act(async () => { loadPage({ scope }); await showPage() })
  }

  it('keeps legacy history away from the current-role unread store', async () => {
    await open('legacy')
    expect(getConversations).toHaveBeenCalledWith('legacy')
    expect(setFromConversations).not.toHaveBeenCalled()
    expect(container.textContent).toContain('历史会话（账号）')
  })

  it('clears the old identity immediately and ignores its late response', async () => {
    let finish!: (value: ChatConversation[]) => void
    getConversations.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await open()
    await act(async () => { epoch++; listeners.forEach(callback => callback()) })
    expect(container.textContent).toContain('当前角色对象')
    await act(async () => finish([conversation('旧身份对象')]))
    expect(container.textContent).not.toContain('旧身份对象')
    expect(setFromConversations).toHaveBeenCalledTimes(1)
  })
})
