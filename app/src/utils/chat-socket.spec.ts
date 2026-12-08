import { beforeEach, describe, expect, it, vi } from 'vitest'

const connectSocket = vi.fn()
const authState = { token: 'account-a' as string | null }
let sessionEpoch = 0

vi.mock('@tarojs/taro', () => ({
  default: { connectSocket },
}))

vi.mock('@/stores/auth', () => ({
  authStore: { getState: () => authState },
}))

vi.mock('@/stores/auth-session', () => ({
  getAuthSessionEpoch: () => sessionEpoch,
  onAuthSessionChange: vi.fn(),
}))

function createTask() {
  return {
    close: vi.fn(),
    send: vi.fn(),
    onOpen: vi.fn(),
    onMessage: vi.fn(),
    onClose: vi.fn(),
    onError: vi.fn(),
  }
}

async function flushPromises() {
  await Promise.resolve()
  await Promise.resolve()
}

describe('chatSocket', async () => {
  const { chatSocket } = await import('./chat-socket')

  beforeEach(() => {
    connectSocket.mockReset()
    authState.token = 'account-a'
    sessionEpoch = 0
  })

  it('closes a socket that resolves after reset instead of accepting its events', async () => {
    let resolveA!: (task: ReturnType<typeof createTask>) => void
    let resolveB!: (task: ReturnType<typeof createTask>) => void
    connectSocket
      .mockReturnValueOnce(new Promise((resolve) => { resolveA = resolve }))
      .mockReturnValueOnce(new Promise((resolve) => { resolveB = resolve }))
    const handler = vi.fn()
    const readHandler = vi.fn()
    const connectHandler = vi.fn()

    const unsubscribe = chatSocket.subscribe(handler)
    const unsubscribeRead = chatSocket.subscribeRead(readHandler)
    const unsubscribeConnect = chatSocket.onConnect(connectHandler)
    authState.token = 'account-b'
    chatSocket.reset()
    expect(connectSocket).toHaveBeenCalledTimes(2)

    const taskA = createTask()
    resolveA(taskA)
    await flushPromises()

    expect(taskA.close).toHaveBeenCalledOnce()
    expect(taskA.onMessage).not.toHaveBeenCalled()

    const taskB = createTask()
    resolveB(taskB)
    await flushPromises()
    taskB.onOpen.mock.calls[0][0]()
    taskB.onMessage.mock.calls[0][0]({ data: JSON.stringify({ event: 'message', data: { id: 2 } }) })
    taskB.onMessage.mock.calls[0][0]({ data: JSON.stringify({ event: 'read', data: { lastReadMessageId: 2 } }) })

    expect(handler).toHaveBeenCalledWith({ id: 2 })
    expect(readHandler).toHaveBeenCalledWith({ lastReadMessageId: 2 })
    expect(connectHandler).toHaveBeenCalledOnce()
    const lateConnectHandler = vi.fn()
    const unsubscribeLateConnect = chatSocket.onConnect(lateConnectHandler)
    expect(lateConnectHandler).toHaveBeenCalledOnce()
    unsubscribeLateConnect()
    unsubscribe()
    expect(taskB.close).not.toHaveBeenCalled()
    unsubscribeRead()
    expect(taskB.close).not.toHaveBeenCalled()
    unsubscribeConnect()
    expect(taskB.close).toHaveBeenCalledOnce()
  })
})
