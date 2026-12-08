import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ChatMessagesPage, PlayerProfile, TeamProfile } from '@/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let showRoom: () => void
let loadRoom: (options: { targetId?: string; targetRole?: string; conversationID?: string }) => Promise<void>
const refreshAuth = vi.fn().mockResolvedValue(undefined)
let authState = {
  userId: 12, userType: 1, token: 'token', isGuest: false,
  activeRole: 'player' as 'player' | 'team',
  avatarUrl: '/player.png', nickname: '账号名', refreshAuth,
}

vi.mock('@tarojs/taro', () => ({
  default: { setNavigationBarTitle: vi.fn(), showToast: vi.fn(), navigateTo: vi.fn(), previewImage: vi.fn() },
  useDidShow: (callback: () => void) => { showRoom = callback },
  useDidHide: vi.fn(),
  useLoad: (callback: typeof loadRoom) => { loadRoom = callback },
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Avatar: ({ src, children }: { src?: string; children?: React.ReactNode }) =>
    src ? React.createElement('img', { src }) : React.createElement('span', null, children),
  Button: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => React.createElement('button', { onClick }, children),
  TextArea: () => null,
}))
vi.mock('zustand/react/shallow', () => ({ useShallow: (selector: unknown) => selector }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
  authStore: { getState: () => authState },
}))
vi.mock('@/utils/guestGuard', () => ({ useGuestGuard: () => ({ checkGuest: async () => false }) }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url?: string | null) => url ? url.startsWith('https://') ? url : `https://example.test${url}` : '' }))
vi.mock('@/utils/chat-socket', () => ({
  chatSocket: { subscribe: () => () => {}, subscribeRead: () => () => {}, onConnect: () => () => {} },
}))
vi.mock('@/services/chat.service', () => ({ getMessages: vi.fn(), markRead: vi.fn().mockResolvedValue(undefined), sendMessage: vi.fn() }))
vi.mock('@/services/player.service', () => ({ getMyPlayer: vi.fn() }))
vi.mock('@/services/team.service', () => ({ getMyTeam: vi.fn(), getTeamIdByUserId: vi.fn() }))
vi.mock('@/services/application.service', () => ({ createApplication: vi.fn() }))
vi.mock('@/components/resume-send-sheet/resume-send-sheet', () => ({
  default: ({ visible, isTeam, onPick }: { visible: boolean; isTeam: boolean; onPick: (type: 'status_image') => void }) =>
    visible ? React.createElement('button', { 'data-team-sheet': String(isTeam), onClick: () => onPick('status_image') }, '发送状态图') : null,
}))
vi.mock('@/pages/chat/counterpart-tag', () => ({ default: () => null }))

describe('ChatRoom sender identity', async () => {
  const { default: Room } = await import('./room')
  const Taro = (await import('@tarojs/taro')).default
  const { getMessages, sendMessage } = await import('@/services/chat.service')
  const { createApplication } = await import('@/services/application.service')
  const { getMyPlayer } = await import('@/services/player.service')
  const { getMyTeam } = await import('@/services/team.service')
  let container: HTMLDivElement
  let root: Root
  const player = { id: 11, userId: 12, realName: '球员甲', isVerified: true } as PlayerProfile
  const team = { id: 9, userId: 12, teamName: '测试队', logoUrl: '/team.png', isVerified: false } as TeamProfile
  const ownAvatars = () => Array.from(container.querySelectorAll('.chat-message-row--self .chat-message-row__avatar'))
  const ownImageUrls = () => ownAvatars().map((avatar) => avatar.querySelector('img:not(.verified-avatar__badge)')?.getAttribute('src'))

  beforeEach(() => {
    authState = { userId: 12, userType: 1, activeRole: 'player', token: 'token', isGuest: false, avatarUrl: '/player.png', nickname: '账号名', refreshAuth }
    refreshAuth.mockReset().mockResolvedValue(undefined)
    vi.mocked(getMyPlayer).mockReset().mockResolvedValue(player)
    vi.mocked(getMyTeam).mockReset().mockResolvedValue(team)
    vi.mocked(getMessages).mockImplementation(async (): Promise<ChatMessagesPage> => ({
      conversationId: `C2Cv2_12_${authState.activeRole}_31_team`, selfRole: authState.activeRole, isLegacy: false,
      counterpart: { id: 31, role: 'team', nickname: '对方', avatarUrl: '/other.png', isVerified: false, userType: 2, playerId: null, teamId: 9 },
      hasMore: false,
      messages: ['text', 'resume_link', 'status_image', 'text'].map((type, index) => ({
        id: index + 1, conversationId: `C2Cv2_12_${authState.activeRole}_31_team`, senderId: index === 3 ? 31 : 12, recipientId: index === 3 ? 12 : 31,
        senderRole: index === 3 ? 'team' : authState.activeRole, recipientRole: index === 3 ? authState.activeRole : 'team',
        type: type as 'text' | 'resume_link' | 'status_image', content: type === 'text' ? '消息' : JSON.stringify({ playerId: 11, ...(type === 'status_image' ? { statusImageUrl: '/status.png' } : {}) }),
        createdAt: 1000 + index, readAt: null,
      })),
    }))
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  const openRoom = async () => {
    await act(async () => root.render(React.createElement(Room)))
    await act(async () => { showRoom(); await loadRoom({ targetId: '31', targetRole: 'team' }) })
  }

  it('uses the player avatar and own verification on all own message types, keeping the counterpart separate', async () => {
    await openRoom()
    expect(ownImageUrls()).toEqual(Array(3).fill('https://example.test/player.png'))
    expect(container.querySelectorAll('.chat-message-row--self .verified-avatar__badge')).toHaveLength(3)
    expect(container.querySelector('.chat-message-row:not(.chat-message-row--self) .chat-message-row__avatar img')?.getAttribute('src')).toBe('https://example.test/other.png')
    expect(container.querySelector('.chat-message-row:not(.chat-message-row--self) .verified-avatar__badge')).toBeNull()
    expect(getMyTeam).not.toHaveBeenCalled()
  })

  it('clears the previous role messages instead of relabeling them after switching', async () => {
    await openRoom()
    authState = { ...authState, userType: 2, activeRole: 'team' }
    await act(async () => root.render(React.createElement(Room)))
    expect(ownImageUrls()).toEqual([])
    expect(container.querySelectorAll('.chat-message-row--self .verified-avatar__badge')).toHaveLength(0)
  })

  it('sends its owned team status card without requiring a player profile or creating an application', async () => {
    authState.userType = 2
    authState.activeRole = 'team'
    vi.mocked(getMyPlayer).mockRejectedValue(new Error('no player profile'))
    vi.mocked(sendMessage).mockImplementation(async (payload) => ({ id: 8, conversationId: 'C2Cv2_12_team_31_team', senderId: 12, recipientId: 31, senderRole: 'team', recipientRole: 'team', type: payload.type, content: payload.content, createdAt: 2000, readAt: null }))
    await openRoom()
    await act(async () => Array.from(container.querySelectorAll('button')).find((button) => button.textContent === '+')?.click())
    expect(container.querySelector('[data-team-sheet="true"]')).not.toBeNull()
    await act(async () => (container.querySelector('[data-team-sheet="true"]') as HTMLButtonElement).click())
    expect(sendMessage).not.toHaveBeenCalled()
    const navigation = vi.mocked(Taro.navigateTo).mock.calls.at(-1)![0]
    expect(navigation.url).toBe('/pages/common/card/select/select?mode=send')
    await act(async () => navigation.events!.statusCardSelected({ templateId: 3 }))
    expect(sendMessage).toHaveBeenCalledWith({ targetId: 31, targetRole: 'team', type: 'status_image', content: JSON.stringify({ teamId: 9, templateId: 3 }) })
    expect(createApplication).not.toHaveBeenCalled()
    expect(container.textContent).toContain('查看球队状态')
  })

  it.each([2, 3])('sends the selected player template %s without defaulting to the first', async (templateId) => {
    vi.mocked(sendMessage).mockClear().mockImplementation(async (payload) => ({ id: 9, conversationId: 'C2Cv2_12_player_31_team', senderId: 12, recipientId: 31, senderRole: 'player', recipientRole: 'team', type: payload.type, content: payload.content, createdAt: 2000, readAt: null }))
    await openRoom()
    await act(async () => Array.from(container.querySelectorAll('button')).find((button) => button.textContent === '+')?.click())
    await act(async () => (container.querySelector('[data-team-sheet="false"]') as HTMLButtonElement).click())
    expect(sendMessage).not.toHaveBeenCalled()
    const navigation = vi.mocked(Taro.navigateTo).mock.calls.at(-1)![0]
    await act(async () => navigation.events!.statusCardSelected({ templateId }))
    expect(sendMessage).toHaveBeenCalledWith({ targetId: 31, targetRole: 'team', type: 'status_image', content: JSON.stringify({ playerId: 11, templateId }) })
  })

  it('opens a received team card using teamId instead of the current player profile', async () => {
    const page = await getMessages('unused')
    vi.mocked(getMessages).mockResolvedValue({ ...page, messages: [{ ...page.messages[3], type: 'status_image', content: JSON.stringify({ teamId: 9, templateId: 2 }) }] })
    await openRoom()
    await act(async () => (container.querySelector('.resume-card') as HTMLElement).click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/common/card/preview/preview?teamId=9&templateId=2' })
  })

  it('falls back to the account avatar when the team profile request fails', async () => {
    authState.userType = 2
    authState.activeRole = 'team'
    vi.mocked(getMyTeam).mockRejectedValue(new Error('missing profile'))
    await openRoom()
    expect(ownImageUrls()).toEqual(Array(3).fill('https://example.test/player.png'))
  })

  it('uses team-name initials when both the logo and account avatar are missing', async () => {
    authState = { ...authState, userType: 2, activeRole: 'team', avatarUrl: '' }
    vi.mocked(getMyTeam).mockResolvedValue({ ...team, logoUrl: '' })
    await openRoom()
    expect(ownAvatars().map((avatar) => avatar.textContent)).toEqual(Array(3).fill('测'))
  })

  it('ignores a previous role request that completes after switching back to player', async () => {
    let finishTeam!: (value: TeamProfile) => void
    authState = { ...authState, userType: 2, activeRole: 'team', avatarUrl: '' }
    vi.mocked(getMyTeam).mockReturnValue(new Promise((resolve) => { finishTeam = resolve }))
    await openRoom()
    authState = { ...authState, userType: 1, activeRole: 'player' }
    await act(async () => root.render(React.createElement(Room)))
    await act(async () => finishTeam(team))
    expect(ownAvatars()).toHaveLength(0)
  })

  it('refreshes the avatar and revoked verification when returning to the room', async () => {
    await openRoom()
    refreshAuth.mockImplementationOnce(async () => { authState = { ...authState, avatarUrl: '/updated.png' } })
    vi.mocked(getMyPlayer).mockResolvedValue({ ...player, isVerified: false })
    await act(async () => showRoom())
    expect(ownImageUrls()).toEqual(Array(3).fill('https://example.test/updated.png'))
    expect(container.querySelectorAll('.chat-message-row--self .verified-avatar__badge')).toHaveLength(0)
  })

  it('previews its own avatar without opening the attached resume card', async () => {
    await openRoom()
    await act(async () => (ownAvatars()[1] as HTMLElement).click())
    expect(Taro.previewImage).toHaveBeenCalledWith({ urls: ['https://example.test/player.png'], current: 'https://example.test/player.png' })
    expect(Taro.navigateTo).not.toHaveBeenCalled()
  })

  it('renders legacy history with account avatars and no sending, badges or receipts', async () => {
    const page = await getMessages('unused')
    vi.mocked(getMessages).mockResolvedValue({ ...page, conversationId: 'C2C12_31', selfRole: null, isLegacy: true,
      counterpart: { ...page.counterpart, role: null, nickname: '账号乙', userType: 0, playerId: null, teamId: null },
      messages: page.messages.map(message => ({ ...message, conversationId: 'C2C12_31', senderRole: null, recipientRole: null })),
    })
    await act(async () => root.render(React.createElement(Room)))
    await act(async () => { showRoom(); await loadRoom({ conversationID: 'C2C12_31' }) })
    expect(container.textContent).toContain('历史记录，仅供查看')
    expect(container.querySelector('.chat-room__input-bar')).toBeNull()
    expect(container.querySelector('.chat-room__receipt')).toBeNull()
    expect(container.querySelector('.verified-avatar__badge')).toBeNull()
    expect(ownImageUrls()).toEqual(Array(3).fill('https://example.test/player.png'))
  })

  it('drops a message fetch that resolves after the auth identity changes', async () => {
    const page = await getMessages('unused')
    let finish!: (value: ChatMessagesPage) => void
    vi.mocked(getMessages).mockReturnValue(new Promise(resolve => { finish = resolve }))
    await act(async () => root.render(React.createElement(Room)))
    let pending!: Promise<void>
    await act(async () => { showRoom(); pending = loadRoom({ targetId: '31', targetRole: 'team' }) })
    const { advanceAuthSession } = await import('@/stores/auth-session')
    await act(async () => {
      authState = { ...authState, activeRole: 'team', userType: 2, token: 'team-token' }
      advanceAuthSession()
      root.render(React.createElement(Room))
    })
    await act(async () => { finish(page); await pending })
    expect(ownAvatars()).toHaveLength(0)
    expect(container.textContent).toContain('身份已切换')
  })
})
