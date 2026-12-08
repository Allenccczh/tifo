import { createStore, useStore } from 'zustand'
import { getConversations } from '@/services/chat.service'
import { chatSocket } from '@/utils/chat-socket'
import { authStore } from '@/stores/auth'
import type { ChatConversation } from '@/types'
import { getAuthSessionEpoch, onAuthSessionChange } from './auth-session'

interface UnreadState {
  total: number
}

interface UnreadActions {
  /** Re-sum unread counts across all conversations. */
  refresh: () => Promise<void>
  /** Apply unread totals from a conversation list that was already fetched. */
  setFromConversations: (list: ChatConversation[], epoch?: number) => void
  reset: () => void
  /** Subscribe once to the chat socket so the badge updates in real time. */
  ensureSubscribed: () => void
}

// Module-level guard so we only ever open one socket subscription for unread,
// regardless of how many times the tabbar mounts across page navigations.
let unsubscribe: (() => void) | null = null
let refreshSequence = 0

function sumUnread(list: ChatConversation[]) {
  return list.reduce((sum, conversation) => sum + (conversation.unreadCount ?? 0), 0)
}

export const unreadStore = createStore<UnreadState & UnreadActions>()((set, get) => ({
  total: 0,

  refresh: async () => {
    const { token, isGuest } = authStore.getState()
    if (!token || isGuest) {
      set({ total: 0 })
      return
    }
    const epoch = getAuthSessionEpoch()
    const sequence = ++refreshSequence
    try {
      const list = await getConversations()
      if (sequence !== refreshSequence) return
      get().setFromConversations(list, epoch)
    } catch {
      // network/not-logged-in — keep the previous value
    }
  },

  setFromConversations: (list, epoch = getAuthSessionEpoch()) => {
    if (epoch !== getAuthSessionEpoch()) return
    refreshSequence += 1
    set({ total: sumUnread(list) })
  },

  reset: () => {
    refreshSequence += 1
    set({ total: 0 })
  },

  ensureSubscribed: () => {
    if (unsubscribe) return
    const unsubscribeMessage = chatSocket.subscribe(() => {
      void get().refresh()
    })
    const unsubscribeConnect = chatSocket.onConnect(() => { void get().refresh() })
    unsubscribe = () => { unsubscribeMessage(); unsubscribeConnect() }
  },
}))

onAuthSessionChange(() => unreadStore.getState().reset())

export function useUnreadStore(): UnreadState & UnreadActions
export function useUnreadStore<T>(selector: (s: UnreadState & UnreadActions) => T): T
export function useUnreadStore<T>(
  selector?: (s: UnreadState & UnreadActions) => T,
): (UnreadState & UnreadActions) | T {
  const select = (selector ?? ((s) => s)) as (s: UnreadState & UnreadActions) => T
  return useStore(unreadStore, select)
}
