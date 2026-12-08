import { beforeEach, describe, expect, it, vi } from 'vitest'

const authState = { token: null as string | null, isGuest: false }
const getConversations = vi.fn()
const subscribe = vi.fn(() => vi.fn())
let sessionEpoch = 0
const sessionListeners = new Set<() => void>()

vi.mock('@/stores/auth', () => ({
  authStore: { getState: () => authState },
}))

vi.mock('@/services/chat.service', () => ({
  getConversations: (...args: unknown[]) => getConversations(...args),
}))

vi.mock('@/utils/chat-socket', () => ({
  chatSocket: { subscribe: (...args: unknown[]) => subscribe(...args), onConnect: vi.fn(() => vi.fn()) },
}))

vi.mock('./auth-session', () => ({
  getAuthSessionEpoch: () => sessionEpoch,
  onAuthSessionChange: (listener: () => void) => {
    sessionListeners.add(listener)
    return () => sessionListeners.delete(listener)
  },
}))

describe('unreadStore', async () => {
  const { unreadStore } = await import('./unread')

  beforeEach(() => {
    authState.token = null
    authState.isGuest = false
    sessionEpoch = 0
    getConversations.mockReset()
    subscribe.mockClear()
    unreadStore.getState().reset()
  })

  it('keeps total at 0 for a guest without fetching', async () => {
    authState.token = 'tok'
    authState.isGuest = true

    await unreadStore.getState().refresh()

    expect(getConversations).not.toHaveBeenCalled()
    expect(unreadStore.getState().total).toBe(0)
  })

  it('keeps total at 0 when there is no token', async () => {
    authState.token = null

    await unreadStore.getState().refresh()

    expect(getConversations).not.toHaveBeenCalled()
    expect(unreadStore.getState().total).toBe(0)
  })

  it('sums unreadCount across conversations for a logged-in user', async () => {
    authState.token = 'tok'
    getConversations.mockResolvedValue([
      { unreadCount: 3 },
      { unreadCount: 0 },
      { unreadCount: 5 },
      {}, // missing unreadCount counts as 0
    ])

    await unreadStore.getState().refresh()

    expect(getConversations).toHaveBeenCalledOnce()
    expect(unreadStore.getState().total).toBe(8)
  })

  it('keeps the previous total when the fetch fails', async () => {
    authState.token = 'tok'
    getConversations.mockResolvedValueOnce([{ unreadCount: 4 }])
    await unreadStore.getState().refresh()
    expect(unreadStore.getState().total).toBe(4)

    getConversations.mockRejectedValueOnce(new Error('network'))
    await unreadStore.getState().refresh()
    expect(unreadStore.getState().total).toBe(4)
  })

  it('keeps the newest result when refreshes resolve out of order', async () => {
    authState.token = 'tok'
    let resolveOlder!: (value: Array<{ unreadCount: number }>) => void
    let resolveNewer!: (value: Array<{ unreadCount: number }>) => void
    getConversations
      .mockReturnValueOnce(new Promise((done) => { resolveOlder = done }))
      .mockReturnValueOnce(new Promise((done) => { resolveNewer = done }))

    const older = unreadStore.getState().refresh()
    const newer = unreadStore.getState().refresh()
    resolveNewer([{ unreadCount: 8 }])
    await newer
    resolveOlder([{ unreadCount: 2 }])
    await older

    expect(unreadStore.getState().total).toBe(8)
  })

  it('does not let an older refresh replace a newer fetched list', async () => {
    authState.token = 'tok'
    let resolve!: (value: Array<{ unreadCount: number }>) => void
    getConversations.mockReturnValue(new Promise((done) => { resolve = done }))

    const refresh = unreadStore.getState().refresh()
    unreadStore.getState().setFromConversations([{ unreadCount: 8 }])
    resolve([{ unreadCount: 2 }])
    await refresh

    expect(unreadStore.getState().total).toBe(8)
  })

  it('reset() clears the total', async () => {
    authState.token = 'tok'
    getConversations.mockResolvedValue([{ unreadCount: 2 }])
    await unreadStore.getState().refresh()
    expect(unreadStore.getState().total).toBe(2)

    unreadStore.getState().reset()
    expect(unreadStore.getState().total).toBe(0)
  })

  it('ignores a completed refresh from a previous auth session', async () => {
    authState.token = 'account-a'
    let resolve!: (value: Array<{ unreadCount: number }>) => void
    getConversations.mockReturnValue(new Promise((done) => { resolve = done }))

    const refresh = unreadStore.getState().refresh()
    authState.token = 'account-b'
    sessionEpoch += 1
    resolve([{ unreadCount: 7 }])
    await refresh

    expect(unreadStore.getState().total).toBe(0)
  })

  it('clears the unread total on an auth-session transition', () => {
    unreadStore.setState({ total: 6 })
    sessionListeners.forEach((listener) => listener())

    expect(unreadStore.getState().total).toBe(0)
  })

  it('subscribes to the chat socket only once across calls', () => {
    unreadStore.getState().ensureSubscribed()
    unreadStore.getState().ensureSubscribed()
    unreadStore.getState().ensureSubscribed()

    expect(subscribe).toHaveBeenCalledOnce()
  })
})
