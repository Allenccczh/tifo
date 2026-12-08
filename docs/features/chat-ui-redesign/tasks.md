## Tasks

### Phase 1: Component & Message List Redesign

**Status**: Completed
**Progress**: 6/6 tasks complete (100%)
**Phase Started**: 2026-03-16
**Phase Completed**: 2026-03-16

> **Parallelism note**: Tasks 1.0 (ChatBubble) and 2.0 (Message List) are completely independent — they touch different files with no shared state. They can be assigned to two sub-agents and executed concurrently.

**Parallel Group A** (tasks 1.0 and 2.0 can start simultaneously):

- [ ] 1.0 Redesign ChatBubble component
  - **Relevant Documentation:**
    - `docs/features/chat-ui-redesign/design.md` — Full design spec, see §4.3 (FR-B1–FR-B4) and §7.3 (`chat-bubble.scss` BEM structure)
    - `AGENTS.md` — Project conventions: BEM SCSS, no inline styles, NutUI component defaults
  - [ ] 1.1 Create `app/src/components/chat-bubble/chat-bubble.scss`
    - Copy the `.chat-bubble` BEM SCSS block from `design.md §7.3` exactly as written
    - Classes to include: `.chat-bubble`, `.chat-bubble--self`, `.chat-bubble--other`, `.chat-bubble__row`, `.chat-bubble__content`, `.chat-bubble__content--self` (bg `#00884b`, text `#fff`, `border-radius: 12px 2px 12px 12px`), `.chat-bubble__content--other` (bg `#f0f0f0`, text `#1f2937`, `border-radius: 2px 12px 12px 12px`), `.chat-bubble__time`, `.chat-bubble__time--self`, `.chat-bubble__time--other` (margin-left 40px)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.2 Rewrite `app/src/components/chat-bubble/chat-bubble.tsx`
    - Update the `ChatBubbleProps` type to add two optional props: `senderAvatar?: string` and `senderName?: string` (see design §4.3 FR-B1)
    - Remove ALL `style={{ ... }}` inline props — replace with `className` references to the new SCSS classes
    - Self message (`isSelf === true`): outer div gets `className="chat-bubble chat-bubble--self"`, bubble gets `className="chat-bubble__content chat-bubble__content--self"`, time gets `className="chat-bubble__time chat-bubble__time--self"`, no avatar rendered
    - Received message (`isSelf === false`): outer div gets `className="chat-bubble chat-bubble--other"`, render a `<View className="chat-bubble__row">` containing: `<Avatar size="small" src={senderAvatar || ''} background={getAvatarColor(senderName || '')}>{!senderAvatar && getAvatarInitial(senderName || '')}</Avatar>` on the left, then the bubble `<View className="chat-bubble__content chat-bubble__content--other">`, time gets `className="chat-bubble__time chat-bubble__time--other"`
    - Add imports: `import { Avatar } from '@nutui/nutui-react-taro'` and `import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'`
    - Add SCSS import: `import './chat-bubble.scss'`
    - Keep the existing `formatTime(ts: number): string` helper function unchanged
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.3 Create Phase 1.0 completion summary
    - Create `docs/tasks/TASK-1.0-CHATBUBBLE-REDESIGN-COMPLETION-SUMMARY.md`
    - Include: files changed, updated prop interface, SCSS classes added, how to verify visually
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

- [ ] 2.0 Redesign Message List page
  - **Relevant Documentation:**
    - `docs/features/chat-ui-redesign/design.md` — Full design spec, see §4.1 (FR-L1–FR-L7), §6.1 (ASCII mockup), §7.2 (`formatConvTime` function), §7.3 (`list.scss` BEM structure)
    - `AGENTS.md` — Project conventions: BEM SCSS, no inline styles, NutUI `Avatar`/`Badge` usage
    - `docs/reference/nutui/components/nutui-icon-summary.md` — Icon import patterns from `@nutui/icons-react-taro`
  - [ ] 2.1 Create `app/src/pages/chat/list/list.scss`
    - Copy the `.chat-list` BEM SCSS block from `design.md §7.3` exactly as written
    - Add `@import '@/styles/tifo-variables.scss';` at the top of the file
    - Classes to include: `.chat-list`, `.chat-list__item` (flex row, `padding: 14px 12px`, bg `#fff`), `.chat-list__body` (flex 1, `margin-left: 12px`, `border-bottom: 1px solid #f0f0f0`), `.chat-list__meta` (flex row, space-between), `.chat-list__name` (bold 16px `#1f2937`, truncate), `.chat-list__time` (12px `#9ca3af`), `.chat-list__footer` (flex row, space-between), `.chat-list__preview` (14px `#9ca3af`, truncate), `.chat-list__badge`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.2 Rewrite `app/src/pages/chat/list/list.tsx`
    - Remove NutUI `Cell` import and all `<Cell ... />` usage
    - Add `formatConvTime(ts: number): string` helper function at the top of the file — copy the exact implementation from `design.md §7.2` (handles: today → `HH:mm`, this week → `周X`, this year → `M/D`, older → `YYYY/M/D`; note: `ts` is Unix **seconds**, multiply by 1000 for `new Date()`)
    - Add imports: `import { Avatar, Badge } from '@nutui/nutui-react-taro'` and `import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'`
    - Add SCSS import: `import './list.scss'`
    - Replace the `conversations.map(...)` JSX. For each `conv`, render:
      ```tsx
      <View
        key={conv.conversationID}
        className="chat-list__item"
        onClick={() => Taro.navigateTo({ url: `/pages/chat/room/room?conversationID=${encodeURIComponent(conv.conversationID)}` })}
      >
        <Avatar
          size="normal"
          src={conv.userProfile?.avatar || ''}
          background={getAvatarColor(conv.userProfile?.nick || conv.conversationID)}
        >
          {!conv.userProfile?.avatar && getAvatarInitial(conv.userProfile?.nick || conv.conversationID)}
        </Avatar>
        <View className="chat-list__body">
          <View className="chat-list__meta">
            <Text className="chat-list__name">
              {conv.userProfile?.nick || conv.conversationID}
            </Text>
            <Text className="chat-list__time">
              {conv.lastMessage?.lastTime ? formatConvTime(conv.lastMessage.lastTime) : ''}
            </Text>
          </View>
          <View className="chat-list__footer">
            <Text className="chat-list__preview">
              {conv.lastMessage?.messageForShow ?? ''}
            </Text>
            {conv.unreadCount > 0 && (
              <View className="chat-list__badge">
                <Badge value={conv.unreadCount > 99 ? '99+' : conv.unreadCount} />
              </View>
            )}
          </View>
        </View>
      </View>
      ```
    - Keep unchanged: `useGuestGuard`, `getUserSig`, TIM SDK init + event listener logic, `AppTabbar`, `TifoEmpty` empty state
    - Wrap the `conversations.map` in a `<View className="chat-list">` container (replaces the previous bare `<View className="page-container">` wrapping the Cell list)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.3 Create Phase 2.0 completion summary
    - Create `docs/tasks/TASK-2.0-CHAT-LIST-REDESIGN-COMPLETION-SUMMARY.md`
    - Include: files changed, NutUI Cell removed, Avatar+Badge added, `formatConvTime` logic summary
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 2: Chat Room Redesign

**Status**: Completed
**Progress**: 7/7 tasks complete (100%)
**Phase Started**: 2026-03-16
**Phase Completed**: 2026-03-16

> **Prerequisite**: Phase 1 task 1.0 (ChatBubble component) must be complete before starting 3.3–3.6 below, because `room.tsx` imports `ChatBubble` and will use the updated `senderAvatar` / `senderName` props. Tasks 3.1 and 3.2 only touch their own files and can start immediately.

- [ ] 3.0 Redesign Chat Room page
  - **Relevant Documentation:**
    - `docs/features/chat-ui-redesign/design.md` — Full design spec: §4.2 (FR-R1–FR-R8), §6.2 (ASCII mockup), §7.2 (`getDateLabel`/`needsDateSeparator`), §7.3 (`room.scss`), §7.4 (new state fields), §7.5 (`room.config.ts`), §7.6 (TIM SDK changes)
    - `AGENTS.md` — Project conventions, Taro platform notes, mini-program constraints
    - `docs/reference/nutui/components/nutui-navbar-summary.md` — NavBar props: `fixed`, `safeAreaInsetTop`, `placeholder`, `back`, `onBackClick`, `zIndex`; note: requires `navigationStyle: 'custom'` in page config
    - `docs/reference/nutui/components/nutui-icon-summary.md` — `ArrowLeft` icon from `@nutui/icons-react-taro`
  - **Parallel Group B** (3.1 and 3.2 are in separate files; start simultaneously, no dependencies on each other or on Phase 1):
    - [ ] 3.1 Update `app/src/pages/chat/room/room.config.ts`
      - Replace `navigationBarTitleText: '聊天'` with `navigationStyle: 'custom'`
      - **Why**: Without `navigationStyle: 'custom'`, WeChat Mini Program renders both the system native nav bar AND the NutUI `NavBar`, causing a double header. This config hides the system bar completely.
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
    - [ ] 3.2 Create `app/src/pages/chat/room/room.scss`
      - Copy the `.chat-room` BEM SCSS block from `design.md §7.3` exactly as written
      - Classes to include: `.chat-room` (flex column, `height: 100vh`, bg `#f5f5f5`), `.chat-room__messages` (flex 1, `padding: 8px 12px`), `.chat-room__date-separator` (centered text, 12px, `#9ca3af`, `margin: 12px 0`), `.chat-room__input-bar` (flex row, align flex-end, gap 8px, bg `#fff`, `border-top: 1px solid #f0f0f0`, safe-area padding), `.chat-room__textarea` (flex 1, bg `#f5f5f5`, `border-radius: 8px`, `max-height: 96px`), `.chat-room__load-more` (centered text, 12px, `#9ca3af`)
      - Safe area lines in `.chat-room__input-bar`: both `padding-bottom: constant(safe-area-inset-bottom)` AND `padding-bottom: env(safe-area-inset-bottom)` (two lines, older and newer syntax)
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
  - [ ] 3.3 Rewrite `room.tsx`: NavBar + contactProfile (requires Phase 1 ChatBubble done)
    - Add new state at the top of the component: `const [contactProfile, setContactProfile] = useState<{ nick: string; avatar: string } | null>(null)`
    - After the TIM SDK login block is complete (after `tim.login` resolves), add a call to fetch the contact's profile: `const profileRes = await timInst.getUserProfile({ userIDList: [resolvedConvID.replace('C2C_', '')] })` then `setContactProfile({ nick: profileRes.data[0]?.nick ?? '', avatar: profileRes.data[0]?.avatar ?? '' })`
    - Change the outermost container from `<View className="page-container" style={{ display: 'flex', ... }}>` to `<View className="chat-room">`
    - Remove the old `style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}` inline style
    - Add NutUI `NavBar` as the first child of the outer container:
      ```tsx
      <NavBar
        fixed
        placeholder
        safeAreaInsetTop
        zIndex={100}
        back={<ArrowLeft size={14} />}
        onBackClick={() => Taro.navigateBack()}
      >
        <Space align="center">
          <Avatar
            size="small"
            src={contactProfile?.avatar || ''}
            background={getAvatarColor(contactProfile?.nick || '')}
          >
            {!contactProfile?.avatar && getAvatarInitial(contactProfile?.nick || '')}
          </Avatar>
          <Text>{contactProfile?.nick || '聊天'}</Text>
        </Space>
      </NavBar>
      ```
    - Add imports: `import { NavBar, Space, Avatar, Button } from '@nutui/nutui-react-taro'`, `import { ArrowLeft } from '@nutui/icons-react-taro'`, `import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'`
    - Add SCSS import: `import './room.scss'`
    - Remove old `import { Input, Button } from '@nutui/nutui-react-taro'` — replace with `import { NavBar, Space, Avatar, Button } from '@nutui/nutui-react-taro'`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.4 Add DateSeparator logic to `room.tsx`
    - Add two helper functions at the top of the file (before the component — copy from `design.md §7.2`):
      - `getDateLabel(ts: number): string` — converts Unix seconds to: `'今天'` / `'昨天'` / `'M月D日'` / `'YYYY年M月D日'`
      - `needsDateSeparator(prev: any, curr: any): boolean` — returns `true` if `prev` is `null` (first message), or if `prev.time` and `curr.time` are on different calendar days (compare year, month, date)
    - In the `messages.map(...)` JSX, wrap each bubble with date separator logic:
      ```tsx
      {messages.map((msg, idx) => (
        <View key={msg.ID || idx} id={`msg-${idx}`}>
          {needsDateSeparator(messages[idx - 1] ?? null, msg) && (
            <View className="chat-room__date-separator">
              <Text>{getDateLabel(msg.time)}</Text>
            </View>
          )}
          <ChatBubble
            content={msg.payload?.text ?? '[消息]'}
            isSelf={msg.from === `cuji_${myUserId}`}
            timestamp={msg.time * 1000}
            senderAvatar={contactProfile?.avatar}
            senderName={contactProfile?.nick}
          />
        </View>
      ))}
      ```
    - **Important**: `msg.time` from TIM SDK is Unix **seconds** — pass `msg.time * 1000` to `ChatBubble`'s `timestamp` prop (which expects milliseconds)
    - Remove the old `id={`msg-${idx}`}` from the inner `ChatBubble` wrapper and put it on the outer `View` instead (as shown above)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.5 Add history loading to `room.tsx`
    - Add new state and ref declarations (see `design.md §7.4`):
      ```typescript
      const [nextReqMessageID, setNextReqMessageID] = useState<string | null>(null)
      const [hasMoreHistory, setHasMoreHistory] = useState(false)
      const [isLoadingMore, setIsLoadingMore] = useState(false)
      const isLoadingMoreRef = useRef(false)
      ```
    - Update the existing initial `getMessageList` call to also capture the cursor:
      ```typescript
      const res = await timInst.getMessageList({ conversationID: resolvedConvID, count: 20 })
      setMessages(res.data?.messageList ?? [])
      setNextReqMessageID(res.data?.nextReqMessageID ?? null)
      setHasMoreHistory(!res.data?.isCompleted)
      ```
    - Add `handleLoadMore` function (use `useCallback` with deps `[tim, hasMoreHistory, conversationID, nextReqMessageID]`):
      ```typescript
      const handleLoadMore = useCallback(async () => {
        if (!tim || !hasMoreHistory || isLoadingMoreRef.current) return
        isLoadingMoreRef.current = true
        setIsLoadingMore(true)
        try {
          const res = await tim.getMessageList({ conversationID, nextReqMessageID, count: 20 })
          setMessages(prev => [...(res.data?.messageList ?? []), ...prev])
          setNextReqMessageID(res.data?.nextReqMessageID ?? null)
          setHasMoreHistory(!res.data?.isCompleted)
        } finally {
          isLoadingMoreRef.current = false
          setIsLoadingMore(false)
        }
      }, [tim, hasMoreHistory, conversationID, nextReqMessageID])
      ```
    - Add `onScrollToUpper={handleLoadMore}` to the existing `<ScrollView>` element
    - Add the load-more hint as the first child inside `ScrollView`:
      ```tsx
      {hasMoreHistory && (
        <View className="chat-room__load-more">
          <Text>{isLoadingMore ? '加载中...' : '上拉加载更多'}</Text>
        </View>
      )}
      ```
    - Add `useCallback` to imports from `'react'` if not already present: `import { useState, useCallback, useRef } from 'react'`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.6 Replace Input with Textarea in `room.tsx`
    - Add Taro Textarea import: `import { View, ScrollView, Textarea } from '@tarojs/components'` (add `Textarea` to existing Taro import)
    - Remove `Input` from the NutUI import (keep `Button`, add `NavBar`, `Space`, `Avatar` from task 3.3)
    - Replace the old input bar `<View style={{ display: 'flex', padding: '8px', borderTop: '1px solid #eee' }}>` with:
      ```tsx
      <View className="chat-room__input-bar">
        <Textarea
          className="chat-room__textarea"
          value={inputText}
          placeholder="输入消息"
          autoHeight
          confirmType="send"
          onInput={(e) => setInputText(e.detail.value)}
        />
        <Button
          type="primary"
          size="small"
          disabled={!tim || !inputText.trim()}
          onClick={handleSend}
        >
          发送
        </Button>
      </View>
      ```
    - **Important**: Taro `Textarea`'s change event handler is `onInput` (not `onChange`), and the value is at `e.detail.value` (not the plain string that NutUI `Input onChange` provides)
    - Verify `handleSend` still works: it calls `tim.createTextMessage`, `tim.sendMessage`, appends to `messages`, and calls `setInputText('')`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.7 Create Phase 3.0 completion summary
    - Create `docs/tasks/TASK-3.0-CHAT-ROOM-REDESIGN-COMPLETION-SUMMARY.md`
    - Include: files changed, NavBar setup notes, TIM `getUserProfile` addition, DateSeparator pattern, history loading mechanism, Textarea migration note
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 3: Build Verification

**Status**: Completed
**Progress**: 3/3 tasks complete (100%)
**Phase Started**: 2026-03-16
**Phase Completed**: 2026-03-16

> **Prerequisite**: All Phase 1 and Phase 2 tasks must be complete.
> No parallelism in this phase — tasks run sequentially (build first, then verify, then summarize).

- [ ] 4.0 Build and verify
  - **Relevant Documentation:**
    - `docs/features/chat-ui-redesign/design.md` — §8 Success Metrics (8 criteria to verify)
    - `AGENTS.md` — Build command: `pnpm run build:weapp` (run from `app/` directory)
  - [ ] 4.1 Run WeChat Mini Program build
    - From the `app/` directory, run: `pnpm run build:weapp`
    - If TypeScript errors appear: check prop types on updated `ChatBubble` (new optional `senderAvatar`/`senderName`), check `Textarea` `onInput` event type
    - If SCSS errors appear: check `@import '@/styles/tifo-variables.scss'` path in `list.scss`; check that all SCSS files use valid BEM class names
    - CSS order warnings during build are **expected and safe to ignore** — they are a webpack bundler artifact, not a logic error
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.2 Verify all 8 success metrics from `design.md §8`
    - [ ] Metric 1 (Visual — List): Message list items show circular avatar, bold name, preview text, formatted timestamp, unread Badge — matches ASCII mockup in `design.md §6.1`
    - [ ] Metric 2 (Date Separators): Send yourself test messages on different days (or mock `msg.time` values). Verify: same-day messages have no separator; cross-day messages show correct label (今天/昨天/M月D日/YYYY年M月D日); first message always has a separator
    - [ ] Metric 3 (History Load): If fewer than 20 messages exist, `hasMoreHistory` is false and no load-more hint appears. If more exist, scrolling to top of `ScrollView` triggers `handleLoadMore` and prepends older messages
    - [ ] Metric 4 (Textarea): Open chat room, type a long message spanning multiple lines. Verify height grows. Verify send clears the box
    - [ ] Metric 5 (NavBar): Chat room shows contact's name (not "聊天") in the nav bar. Tap the back `←` button — it navigates back to the list
    - [ ] Metric 6 (No inline styles): Open `chat-bubble.tsx`, `list.tsx`, `room.tsx` — confirm zero `style={{ }}` JSX props
    - [ ] Metric 7 (Build): Build from 4.1 succeeded with no TypeScript/SCSS errors
    - [ ] Metric 8 (Regression): Navigate from home → chat tab → list → tap a conversation → room loads. Send a test message — it appears as a green right-aligned bubble. Receive a message — it appears as a gray left-aligned bubble with avatar. Guest users are still blocked by the guard modal
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.3 Create Phase 4.0 completion summary
    - Create `docs/tasks/TASK-4.0-BUILD-VERIFICATION-COMPLETION-SUMMARY.md`
    - Include: build result, which metrics passed, any known limitations (e.g., scroll position jumps after history prepend — acceptable per design §9 Open Questions #3)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
