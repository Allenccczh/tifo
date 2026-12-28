import Taro from '@tarojs/taro'
import { authStore } from '@/stores/auth'
import { getAuthSessionEpoch, onAuthSessionChange } from '@/stores/auth-session'
import { ensureServerConfig, getWsBaseUrl, isServerConfigReady } from './server-config'
import type { ChatMessage, ChatReadReceipt } from '@/types'

type MessageHandler = (msg: ChatMessage) => void
type ReadHandler = (receipt: ChatReadReceipt) => void
type ConnectHandler = () => void

const WS_PATH = '/ws/chat'

/** Decode an ArrayBuffer of UTF-8 bytes to a string (weapp-safe, no TextDecoder). */
function decodeArrayBuffer(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  // Prefer TextDecoder when available (H5); fall back to manual UTF-8 decoding
  // for the Mini Program runtime, which lacks TextDecoder.
  const TD = (typeof TextDecoder !== 'undefined' ? TextDecoder : undefined) as
    | (new (label?: string) => { decode(input: Uint8Array): string })
    | undefined
  if (TD) return new TD('utf-8').decode(bytes)

  let result = ''
  let i = 0
  while (i < bytes.length) {
    const byte1 = bytes[i++]
    if (byte1 < 0x80) {
      result += String.fromCharCode(byte1)
    } else if (byte1 >= 0xc0 && byte1 < 0xe0) {
      const byte2 = bytes[i++] & 0x3f
      result += String.fromCharCode(((byte1 & 0x1f) << 6) | byte2)
    } else if (byte1 >= 0xe0 && byte1 < 0xf0) {
      const byte2 = bytes[i++] & 0x3f
      const byte3 = bytes[i++] & 0x3f
      result += String.fromCharCode(((byte1 & 0x0f) << 12) | (byte2 << 6) | byte3)
    } else {
      // 4-byte sequence → surrogate pair
      const byte2 = bytes[i++] & 0x3f
      const byte3 = bytes[i++] & 0x3f
      const byte4 = bytes[i++] & 0x3f
      let cp = ((byte1 & 0x07) << 18) | (byte2 << 12) | (byte3 << 6) | byte4
      cp -= 0x10000
      result += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff))
    }
  }
  return result
}

function resolveWsUrl(token: string): string {
  const path = `${WS_PATH}?token=${encodeURIComponent(token)}&protocol=2&agent=1`
  // H5: connect to the page origin so the dev-server proxy can forward `/ws/chat`.
  if (process.env.TARO_ENV === 'h5' && typeof window !== 'undefined') {
    const loc = window.location
    const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${loc.host}${path}`
  }
  const base = getWsBaseUrl()
  return `${base}${path}`
}

/**
 * Singleton chat socket over `Taro.connectSocket` (works in WeChat Mini Program
 * and H5). Handles auto-reconnect with exponential backoff and notifies
 * subscribers of incoming messages and connection events so they can close
 * initial-snapshot gaps and refetch any history missed while offline.
 */
class ChatSocket {
  private task: Taro.SocketTask | null = null
  private connecting = false
  private connected = false
  private manualClose = false
  private reconnectAttempts = 0
  private connectionEpoch = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private readonly handlers = new Set<MessageHandler>()
  private readonly readHandlers = new Set<ReadHandler>()
  private readonly connectHandlers = new Set<ConnectHandler>()

  /** Subscribe to incoming messages. Connects on first subscriber. */
  subscribe(handler: MessageHandler): () => void {
    this.handlers.add(handler)
    this.connect()
    return () => {
      this.handlers.delete(handler)
      this.teardownIfIdle()
    }
  }

  /** Subscribe to read receipts. Connects on first subscriber. */
  subscribeRead(handler: ReadHandler): () => void {
    this.readHandlers.add(handler)
    this.connect()
    return () => {
      this.readHandlers.delete(handler)
      this.teardownIfIdle()
    }
  }

  /** Subscribe to every successful connection, including the initial one. */
  onConnect(handler: ConnectHandler): () => void {
    this.connectHandlers.add(handler)
    this.connect()
    if (this.connected) handler()
    return () => {
      this.connectHandlers.delete(handler)
      this.teardownIfIdle()
    }
  }

  private teardownIfIdle() {
    if (this.handlers.size === 0 && this.readHandlers.size === 0 && this.connectHandlers.size === 0) {
      this.disconnect()
    }
  }

  private connect() {
    if (process.env.TARO_APP_LOCAL_MOCK === '1') return
    if (this.task || this.connecting) return
    const token = authStore.getState().token
    if (!token) return
    const connectionEpoch = this.connectionEpoch
    const sessionEpoch = getAuthSessionEpoch()
    this.connecting = true
    this.manualClose = false
    if (!isServerConfigReady()) {
      void ensureServerConfig().then(() => {
        if (this.manualClose || connectionEpoch !== this.connectionEpoch || sessionEpoch !== getAuthSessionEpoch()) {
          this.connecting = false
          return
        }
        const currentToken = authStore.getState().token
        if (!currentToken) {
          this.connecting = false
          return
        }
        this.openSocket(currentToken, connectionEpoch, sessionEpoch)
      })
      return
    }
    this.openSocket(token, connectionEpoch, sessionEpoch)
  }

  private openSocket(token: string, connectionEpoch: number, sessionEpoch: number) {
    Taro.connectSocket({ url: resolveWsUrl(token) })
      .then((task) => {
        if (this.manualClose || connectionEpoch !== this.connectionEpoch || sessionEpoch !== getAuthSessionEpoch()) {
          try { task.close({}) } catch { /* ignore */ }
          return
        }
        this.task = task
        task.onOpen(() => {
          if (!this.isCurrent(task, connectionEpoch, sessionEpoch)) return
          this.connecting = false
          this.connected = true
          this.reconnectAttempts = 0
          this.startPing()
          this.connectHandlers.forEach((h) => h())
        })
        task.onMessage((res) => {
          if (this.isCurrent(task, connectionEpoch, sessionEpoch)) this.handleFrame(res.data)
        })
        task.onClose(() => this.handleClose(task, connectionEpoch, sessionEpoch))
        task.onError(() => this.handleClose(task, connectionEpoch, sessionEpoch))
      })
      .catch(() => {
        if (connectionEpoch !== this.connectionEpoch || sessionEpoch !== getAuthSessionEpoch()) return
        this.connecting = false
        this.scheduleReconnect()
      })
  }

  private isCurrent(task: Taro.SocketTask, connectionEpoch: number, sessionEpoch: number) {
    return this.task === task && connectionEpoch === this.connectionEpoch && sessionEpoch === getAuthSessionEpoch()
  }

  private handleFrame(data: string | ArrayBuffer) {
    try {
      // weapp may deliver frames as ArrayBuffer — decode to UTF-8 text first,
      // otherwise String(buffer) yields "[object ArrayBuffer]" and drops the frame.
      const text = typeof data === 'string' ? data : decodeArrayBuffer(data)
      const frame = JSON.parse(text)
      if (frame?.event === 'message' && frame.data) {
        this.handlers.forEach((h) => h(frame.data as ChatMessage))
      } else if (frame?.event === 'read' && frame.data) {
        this.readHandlers.forEach((h) => h(frame.data as ChatReadReceipt))
      }
    } catch {
      /* ignore non-JSON frames (e.g. pong) */
    }
  }

  private startPing() {
    this.stopPing()
    this.pingTimer = setInterval(() => {
      try {
        this.task?.send({ data: JSON.stringify({ event: 'ping' }) })
      } catch {
        /* ignore */
      }
    }, 25000)
  }

  private stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  private handleClose(task?: Taro.SocketTask, connectionEpoch?: number, sessionEpoch?: number) {
    // Ignore close/error events from a socket we've already superseded (e.g. the
    // old task's async onClose arriving after reset() opened a new one), so a
    // stale event can't null out the fresh task or trigger a spurious reconnect.
    if (task && (task !== this.task || connectionEpoch !== this.connectionEpoch || sessionEpoch !== getAuthSessionEpoch())) return
    this.stopPing()
    this.task = null
    this.connecting = false
    this.connected = false
    if (this.manualClose) return
    this.scheduleReconnect()
  }

  private scheduleReconnect() {
    if (this.reconnectTimer || this.manualClose) return
    if (this.handlers.size === 0 && this.readHandlers.size === 0 && this.connectHandlers.size === 0) return
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 15000)
    this.reconnectAttempts += 1
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, delay)
  }

  private disconnect() {
    this.connectionEpoch += 1
    this.manualClose = true
    this.stopPing()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    try {
      this.task?.close({})
    } catch {
      /* ignore */
    }
    this.task = null
    this.connecting = false
    this.connected = false
    this.reconnectAttempts = 0
  }

  /**
   * Force-teardown the socket and reconnect with the *current* auth token when
   * subscribers remain. Auth-session transitions invoke this automatically
   * because the token is baked into the socket URL.
   */
  reset() {
    this.disconnect()
    if (this.handlers.size > 0 || this.readHandlers.size > 0 || this.connectHandlers.size > 0) {
      // connect() re-reads the token; a null token (post-logout) no-ops safely.
      this.connect()
    }
  }
}

export const chatSocket = new ChatSocket()

onAuthSessionChange(() => chatSocket.reset())
