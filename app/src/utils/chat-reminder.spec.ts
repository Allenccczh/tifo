import { expect, it, vi } from 'vitest'

vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: vi.fn(),
    setStorageSync: vi.fn(),
    getSetting: vi.fn(),
  },
}))

vi.mock('@/stores/auth', () => ({
  authStore: {
    getState: () => ({ token: 'account-token', isGuest: false, userId: 7 }),
    subscribe: () => vi.fn(),
  },
}))

vi.mock('./request', () => ({
  del: vi.fn(),
  get: vi.fn().mockResolvedValue({ mode: 'off' }),
  post: vi.fn().mockResolvedValue(null),
}))

it('renews foreground presence without a chat socket and stops reporting after hide', async () => {
  vi.stubEnv('TARO_ENV', 'weapp')
  vi.useFakeTimers()
  const { setChatReminderVisibility, watchChatReminderAccount } = await import('./chat-reminder')
  const { post } = await import('./request')
  const stop = watchChatReminderAccount()

  try {
    setChatReminderVisibility(true)
    vi.advanceTimersByTime(76_000)
    const presence = vi.mocked(post).mock.calls.map(([, data]) => data)
    expect(presence).toEqual([1, 2, 3, 4].map(sequence => expect.objectContaining({ foreground: true, sequence })))

    setChatReminderVisibility(false)
    vi.advanceTimersByTime(76_000)
    expect(post).toHaveBeenCalledTimes(5)
    expect(post).toHaveBeenLastCalledWith('/chat/reminder/presence?renewable=1', expect.objectContaining({ foreground: false, sequence: 5 }))

    setChatReminderVisibility(true)
    stop()
    vi.advanceTimersByTime(76_000)
    expect(post).toHaveBeenCalledTimes(6)
  } finally {
    stop()
    vi.useRealTimers()
    vi.unstubAllEnvs()
  }
})

it('allows another subscription from the Messages tab after delivery', async () => {
  vi.stubEnv('TARO_ENV', 'weapp')
  const { default: Taro } = await import('@tarojs/taro')
  const { get } = await import('./request')
  const { refreshChatReminder, shouldPromptChatReminder } = await import('./chat-reminder')
  const status = { mode: 'wechat', templateId: 'chat-template', prompted: true, available: false, sending: false }

  try {
    vi.mocked(Taro.getSetting).mockResolvedValue({ subscriptionsSetting: { mainSwitch: true } } as Awaited<ReturnType<typeof Taro.getSetting>>)
    vi.mocked(get).mockResolvedValue({ ...status, outcome: 'sent' })
    await refreshChatReminder()
    expect(shouldPromptChatReminder()).toBe(true)

    vi.mocked(get).mockResolvedValue({ ...status, outcome: null })
    await refreshChatReminder()
    expect(shouldPromptChatReminder()).toBe(false)
  } finally {
    vi.mocked(get).mockResolvedValue({ mode: 'off' })
    await refreshChatReminder()
    vi.unstubAllEnvs()
  }
})
