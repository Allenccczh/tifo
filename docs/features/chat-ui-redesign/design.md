# Chat UI 重设计 — Chat UI Redesign

> **Feature**: 将消息列表和聊天室从功能性 UI 升级为 Telegram 风格的精致即时通讯体验
> **Last Updated**: 2026-03-15

---

## 1. Introduction / Overview

当前聊天功能在 TiFo 中已具备核心 TIM SDK 能力（发送/接收消息、会话列表），但 UI 极为简陋：

- **消息列表**（`pages/chat/list/list.tsx`）：使用原生 NutUI `Cell` 渲染会话，没有头像、没有时间戳、未读数以纯文本字符串显示在 `extra` prop 中。
- **聊天室**（`pages/chat/room/room.tsx`）：无自定义导航栏（依赖系统默认标题"聊天"），`ScrollView` + `ChatBubble` 列表，输入区仅为单行 `Input` + 发送按钮，全部使用 inline styles，无 SCSS 文件。
- **气泡组件**（`components/chat-bubble/chat-bubble.tsx`）：纯 inline styles，自发消息背景色为深灰 `#333`（与品牌色无关），接收消息无头像。

本次重设计目标是在不引入新依赖的前提下，充分利用已有的 NutUI 组件（`Avatar`, `Badge`, `NavBar`, `Textarea`）和现有工具函数（`getAvatarInitial`, `getAvatarColor`），将两个页面和气泡组件升级为 Telegram 风格的精致即时通讯 UI，同时补齐三个用户体验缺失项：日期分隔符、历史消息上拉加载、多行输入框。

---

## 2. Goals

1. **消息列表对标 Telegram 风格**：头像 + 粗体名字 + 消息预览 + 时间戳 + 红色未读徽章，每行信息密度与视觉层次均匹配主流即时通讯 App。
2. **聊天室品牌化**：自发消息气泡改为品牌绿（`#00884b`），自定义顶部导航栏展示联系人头像 + 名字，取代系统默认"聊天"标题。
3. **接收消息显示头像**：接收到的消息在气泡左侧显示发送方 32px 圆形头像（图片或首字母 fallback），与 Telegram/微信风格一致。
4. **补齐缺失的聊天体验**：日期分隔符（今天/昨天/M月D日）、滚动到顶部加载更多历史消息、多行文本输入替代单行 `Input`。
5. **最大化复用 NutUI 组件，最小化自定义 CSS**：整个改动的自定义 SCSS 不超过 80 行，全部使用 BEM 命名，无 inline styles。

---

## 3. User Stories

| # | As a... | I want to... | So that... |
|---|---------|-------------|------------|
| U1 | 登录用户 | 在消息列表看到每个会话的头像、名字、最后一条消息预览、时间戳和未读计数 | 我可以一目了然地判断哪些会话需要优先回复 |
| U2 | 登录用户 | 在聊天室顶部看到对方的头像和名字 | 我清楚地知道自己在与谁聊天，而不是看到系统标题"聊天" |
| U3 | 登录用户 | 看到接收到的消息旁边有发送方的头像 | 在将来的群聊场景中也能区分发言者，且当前 C2C 对话视觉上与主流 App 一致 |
| U4 | 登录用户 | 在消息之间看到日期分隔符（今天 / 昨天 / X月X日） | 我能快速感知消息的时间跨度，无需逐一查看时间戳 |
| U5 | 登录用户 | 滚动到聊天室顶部时自动加载更早的历史消息 | 我可以查看完整的对话历史，不受初始加载数量（20条）的限制 |
| U6 | 登录用户 | 使用多行文本框输入较长的消息 | 输入长文本时不会因为单行输入框而频繁折返 |

---

## 4. Functional Requirements

### 4.1 消息列表（`pages/chat/list`）

**FR-L1** 每个会话行包含以下元素：
- 左侧：48px 圆形 `Avatar`。若 `conv.userProfile?.avatar` 有值则显示图片；否则用 `getAvatarColor(name)` 作为背景色、`getAvatarInitial(name)` 作为文字。
- 中间（两行）：第一行显示联系人名字，`font-size: 16px`，`font-weight: 600`，颜色 `#1f2937`；第二行显示 `conv.lastMessage?.messageForShow`，`font-size: 14px`，颜色 `#9ca3af`，单行超出截断（`text-overflow: ellipsis`）。
- 右侧（两行）：第一行显示格式化时间戳（`conv.lastMessage?.lastTime` 单位：Unix 秒，见 FR-L3）；第二行显示未读徽章（见 FR-L2）。

**FR-L2** 未读徽章规则：
- `conv.unreadCount === 0`：右侧第二行为空。
- `1 <= conv.unreadCount <= 99`：显示 NutUI `Badge`，`value={conv.unreadCount}`。
- `conv.unreadCount > 99`：显示 NutUI `Badge`，`value="99+"`（传字符串）。
- 徽章使用 NutUI `Badge` 默认红色背景，不自定义颜色。

**FR-L3** 时间戳格式化函数 `formatConvTime(ts: number): string`（`ts` 为 Unix 秒）：
- 今天：只显示 `HH:mm`（24小时制，例：`14:32`）
- 今天之前、本周内：显示星期几（`周一` ~ `周日`）
- 更早、本年内：显示 `M/D`（例：`3/10`）
- 跨年：显示 `YYYY/M/D`

**FR-L4** 行分隔符从左侧头像右边缘（约 `72px`）开始，而非从左边缘开始，与 Telegram 风格一致。实现方式：在中间内容区域底部加 `border-bottom: 1px solid #f0f0f0`，而非给整行加分隔符。

**FR-L5** 点击行仍使用 `Taro.navigateTo({ url: \`/pages/chat/room/room?conversationID=...\` })` 跳转，逻辑不变。

**FR-L6** 空状态保持使用现有 `TifoEmpty` 组件（`description="暂无消息"`）。

**FR-L7** 不再使用 NutUI `Cell` 渲染会话列表，改为手动构建 JSX 行，以便完全控制布局。

### 4.2 聊天室（`pages/chat/room`）

**FR-R1** 自定义顶部导航栏（Custom NavBar）：
- 使用 NutUI `NavBar`，`back` prop 传入 `<ArrowLeft size={14} />` 图标，`onBackClick` 调用 `Taro.navigateBack()`。
- `children`（标题区域）渲染 `Space align="center"` 内嵌：`Avatar size="small"`（32px，联系人头像或首字母 fallback）+ 联系人名字文字。
- `fixed={true}`，`placeholder={true}`，`safeAreaInsetTop={true}`，`zIndex={100}`。
- `room.config.ts` 必须设置 `navigationStyle: 'custom'`，否则自定义 NavBar 与系统导航栏会同时显示。

**FR-R2** 联系人信息加载（新增状态字段）：
- 新增 `contactProfile: { nick: string; avatar: string } | null` 状态。
- 在 TIM SDK 登录就绪后，调用 `timInst.getUserProfile({ userIDList: [targetUserId] })` 获取联系人资料，填充 `contactProfile`。
- `targetUserId` 从 `conversationID.replace('C2C_', '')` 提取。

**FR-R3** 消息列表渲染：
- 继续使用 `ScrollView`，`scrollY`，设置 `scrollIntoView` 锁定到最新消息。
- 在相邻两条消息之间，若日期不同（按日历天），则插入 `DateSeparator` 元素（见 FR-R5）。
- 消息列表最顶部：若 `hasMoreHistory` 为 `true`，显示"上拉加载更多"提示文字；加载中显示加载状态。

**FR-R4** 消息气泡（通过改造 `ChatBubble` 组件，见第 4.3 节）：
- 自发消息：右对齐，绿色背景 `#00884b`，白色文字，**不显示头像**。
- 接收消息：左对齐，浅灰背景 `#f0f0f0`，深色文字 `#1f2937`，左侧显示 32px 圆形头像（`Avatar size="small"`）。
- 时间戳显示在气泡下方，`12px`，`#9ca3af`。

**FR-R5** 日期分隔符 `DateSeparator`（内联函数组件）：
- 外观：居中文字，`12px`，颜色 `#9ca3af`，上下 `margin: 12px 0`。
- 文字格式由 `getDateLabel(ts: number): string` 函数生成（`ts` 为 Unix 秒）：
  - 同一日历天（与设备当天对比）→ `"今天"`
  - 昨天 → `"昨天"`
  - 当年内（非今天、非昨天）→ `"M月D日"`（例：`"3月10日"`）
  - 跨年 → `"YYYY年M月D日"`（例：`"2025年12月31日"`）
- 函数 `needsDateSeparator(prev, curr)` 判断相邻消息是否跨日历天（第一条消息前也显示分隔符）。

**FR-R6** 历史消息加载（上拉加载更多）：
- 新增状态：`nextReqMessageID: string | null`（TIM SDK 游标）、`hasMoreHistory: boolean`、`isLoadingMore: boolean`（+对应 ref 防重复）。
- 首次加载：`getMessageList({ conversationID, count: 20 })`，从响应的 `res.data.nextReqMessageID` 和 `res.data.isCompleted` 更新状态。
- 用户滚动 `ScrollView` 触发 `onScrollToUpper` 时：若 `hasMoreHistory && !isLoadingMoreRef.current`，调用 `getMessageList({ conversationID, nextReqMessageID, count: 20 })`，将新消息 **prepend**（前置）到消息数组。
- 加载中期间锁定 ref，防止重复触发。

**FR-R7** 多行输入区（Input Bar）：
- 将 NutUI `Input`（单行）替换为 Taro 原生 `Textarea`（`import { Textarea } from '@tarojs/components'`）。
- `autoHeight={true}`，SCSS 限制 `max-height: 96px`（约 4 行）。
- `confirmType="send"`（小程序键盘显示"发送"按钮）。
- 发送按钮：保持 NutUI `Button type="primary" size="small"`，文字"发送"，逻辑不变。
- 整个输入区用 `View` 包裹，`border-top: 1px solid #f0f0f0`，`padding: 8px 12px`，背景色 `#ffffff`。
- 输入区不覆盖消息区，整个 page 使用 `flex-direction: column`，消息区 `flex: 1`，输入区高度自适应。

**FR-R8** 发送逻辑不变：调用 `tim.createTextMessage` + `tim.sendMessage`，发送后 `setMessages(prev => [...prev, msg])` 并清空输入框。

### 4.3 ChatBubble 组件

**FR-B1** 更新 Props 类型定义：

```typescript
type ChatBubbleProps = {
  content: string
  isSelf: boolean
  timestamp: number        // Unix 毫秒（room.tsx 传入 msg.time * 1000）
  senderAvatar?: string    // 头像 URL，空字符串或 undefined 时 fallback 到首字母
  senderName?: string      // 用于首字母 fallback，仅接收消息时有意义
}
```

**FR-B2** 自发消息布局（`isSelf === true`）：
- 整行右对齐（`align-items: flex-end`）。
- 气泡背景 `#00884b`，文字 `#ffffff`，`border-radius: 12px 2px 12px 12px`（右上角小圆角模拟气泡尾部方向）。
- `max-width: 70%`，`padding: 10px 14px`。
- 时间戳在气泡下方，右对齐。

**FR-B3** 接收消息布局（`isSelf === false`）：
- 整行左对齐（`align-items: flex-end`）。
- 左侧 32px 圆形 `Avatar size="small"`，底对齐（与气泡底部平齐）。
- 头像与气泡之间 `8px` 间距。
- 气泡背景 `#f0f0f0`，文字 `#1f2937`，`border-radius: 2px 12px 12px 12px`（左上角小圆角）。
- `max-width: 70%`，`padding: 10px 14px`。
- 时间戳在气泡下方，左对齐（缩进 40px = 头像 32px + gap 8px）。

**FR-B4** 删除所有 inline styles，全部迁移到 `chat-bubble.scss`（BEM 命名）。

---

## 5. Non-Goals（超出范围）

- **图片/文件消息**：只处理文本消息。`payload` 无 text 时继续显示 `'[消息]'` fallback，不新增图片预览能力。
- **群聊（Group Chat）**：只针对 C2C 单聊（`C2C_xxx`）。群聊 UI 差异不在本次范围。
- **消息状态指示器**（发送中 / 已送达 / 已读）：不实现。
- **长按消息菜单**（复制、撤回、引用）：不实现。
- **输入状态提示**（对方正在输入...）：不实现。
- **表情面板**：不实现，键盘发送纯文本。
- **推送通知/小程序订阅消息**：不涉及。
- **list.config.ts**：消息列表页继续使用系统导航栏，`navigationBarTitleText: '消息'` 保留不变。

---

## 6. Design Considerations

### 6.1 消息列表项 ASCII 示意（375px 宽度）

```
┌──────────────────────────────────────────────────┐
│                                                  │
│  [AV]   张三                        14:32        │
│         你好，明天比赛见！            🔴2         │
│         ─────────────────────────────────        │  ← 分隔线从 72px 处开始
└──────────────────────────────────────────────────┘
```

尺寸细节：
- 外层 `padding: 14px 12px`
- `[AV]`：48px 圆形 Avatar（图片或首字母+背景色）
- 头像与文字区间距：`12px`
- 名字行：`font-size: 16px; font-weight: 600; color: #1f2937`，截断 1 行
- 预览行：`font-size: 14px; color: #9ca3af`，截断 1 行（`text-overflow: ellipsis`）
- 时间戳：`font-size: 12px; color: #9ca3af`，右对齐
- 未读徽章：NutUI `Badge`，位于时间戳正下方右对齐
- 分隔线：中间内容区域底部 `border-bottom: 1px solid #f0f0f0`（从头像右边开始）

### 6.2 聊天室 ASCII 示意

```
┌─────────────────────────────────────────────────┐
│  ←   [AV]  张三                                  │  ← NutUI NavBar (fixed)
│                                                  │     back=<ArrowLeft>
├─────────────────────────────────────────────────┤
│                                                  │
│                   ─── 今天 ───                   │  ← DateSeparator
│                                                  │
│  [AV] ┌────────────────────────┐                 │
│       │   明天几点集合？        │                 │  ← 接收消息 (#f0f0f0)
│       └────────────────────────┘                 │
│       09:30                                      │
│                                                  │
│               ┌────────────────────────┐         │
│               │   下午三点，老地方      │         │  ← 自发消息 (#00884b)
│               └────────────────────────┘         │
│                                        10:15     │
├─────────────────────────────────────────────────┤
│  ┌──────────────────────────────────┐  [ 发送 ]  │  ← 输入区 (Textarea + Button)
└──────────────────────────────────────────────────┘
```

布局要点：
- 整个 page：`display: flex; flex-direction: column; height: 100vh`
- `NavBar`：`fixed + placeholder`（占位高度），页面内容不被遮挡
- 消息区 `ScrollView`：`flex: 1; overflow-y: auto; padding: 0 12px`
- 输入区 `View`：高度自适应，`border-top: 1px solid #f0f0f0; padding: 8px 12px; background: #fff; display: flex; align-items: flex-end; gap: 8px`
- 底部安全区：`padding-bottom: env(safe-area-inset-bottom)`

### 6.3 气泡对比

```
接收消息:
  [AV]  ┌──────────────────────┐
        │  消息内容              │   bg: #f0f0f0, color: #1f2937
        └──────────────────────┘   border-radius: 2px 12px 12px 12px
        09:30

自发消息:
              ┌──────────────────────┐
              │  消息内容              │   bg: #00884b, color: #fff
              └──────────────────────┘   border-radius: 12px 2px 12px 12px
                              10:15
```

### 6.4 NutUI 组件使用映射

| 需求 | 组件 | Props 说明 |
|------|-----|-----------|
| 会话头像 | NutUI `Avatar` | `size="normal"` + `src` 或 `background` + 首字母子元素 |
| 未读徽章 | NutUI `Badge` | `value={count}` 或 `value="99+"` |
| 气泡头像 | NutUI `Avatar` | `size="small"` (32px) |
| 聊天室顶部栏 | NutUI `NavBar` | `fixed safeAreaInsetTop placeholder back={<ArrowLeft />}` |
| 导航栏联系人 | NutUI `Space` + `Avatar` | `align="center"` |
| 多行输入 | Taro `Textarea` | `autoHeight confirmType="send"` |
| 发送按钮 | NutUI `Button` | `type="primary" size="small"` |

---

## 7. Technical Considerations

### 7.1 文件变更清单

| 文件路径 | 操作 | 说明 |
|---------|------|------|
| `app/src/pages/chat/list/list.tsx` | 重写 | 替换 `Cell` 列表为手动 JSX 行，使用 `Avatar` + `Badge`，添加时间戳格式化 |
| `app/src/pages/chat/list/list.scss` | 新增 | `.chat-list` BEM 样式 |
| `app/src/pages/chat/room/room.tsx` | 重写 | 加入 `NavBar`、联系人资料加载、`DateSeparator`、历史分页加载、`Textarea` 输入 |
| `app/src/pages/chat/room/room.scss` | 新增 | `.chat-room` BEM 样式 |
| `app/src/components/chat-bubble/chat-bubble.tsx` | 重写 | 新增 `senderAvatar` / `senderName` props，左侧头像，绿色自发气泡 |
| `app/src/components/chat-bubble/chat-bubble.scss` | 新增 | `.chat-bubble` BEM 样式 |
| `app/src/pages/chat/room/room.config.ts` | 修改 | 新增 `navigationStyle: 'custom'`，移除 `navigationBarTitleText` |

`app.config.ts`、`list.config.ts` 不需要修改。

### 7.2 新增工具函数（定义在各自文件内）

**`list.tsx` 内部** — `formatConvTime(ts: number): string`（`ts` 为 Unix 秒）：

```typescript
function formatConvTime(ts: number): string {
  const d = new Date(ts * 1000)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diffDays = Math.floor((today.getTime() - msgDay.getTime()) / 86400000)

  if (diffDays === 0) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  if (diffDays < 7) {
    const days = ['日', '一', '二', '三', '四', '五', '六']
    return `周${days[d.getDay()]}`
  }
  if (d.getFullYear() === now.getFullYear()) {
    return `${d.getMonth() + 1}/${d.getDate()}`
  }
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}
```

**`room.tsx` 内部** — `getDateLabel(ts: number): string` 和 `needsDateSeparator(prev, curr)`:

```typescript
function getDateLabel(ts: number): string {
  const d = new Date(ts * 1000)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diffDays = Math.floor((today.getTime() - msgDay.getTime()) / 86400000)

  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '昨天'
  if (d.getFullYear() === now.getFullYear()) {
    return `${d.getMonth() + 1}月${d.getDate()}日`
  }
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

function needsDateSeparator(prev: any, curr: any): boolean {
  if (!prev) return true  // 第一条消息前始终显示
  const prevDay = new Date(prev.time * 1000)
  const currDay = new Date(curr.time * 1000)
  return prevDay.getFullYear() !== currDay.getFullYear()
      || prevDay.getMonth() !== currDay.getMonth()
      || prevDay.getDate() !== currDay.getDate()
}
```

### 7.3 SCSS 结构（BEM）

**`list.scss`**:

```scss
@import '@/styles/tifo-variables.scss';

.chat-list {
  background: #f5f5f5;

  &__item {
    display: flex;
    align-items: center;
    padding: 14px 12px;
    background: #ffffff;
  }

  &__body {
    flex: 1;
    min-width: 0;
    margin-left: 12px;
    border-bottom: 1px solid #f0f0f0;
    padding-bottom: 14px;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 4px;
  }

  &__name {
    font-size: 16px;
    font-weight: 600;
    color: #1f2937;
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__time {
    font-size: 12px;
    color: #9ca3af;
    flex-shrink: 0;
    margin-left: 8px;
  }

  &__footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  &__preview {
    font-size: 14px;
    color: #9ca3af;
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__badge {
    flex-shrink: 0;
    margin-left: 8px;
  }
}
```

**`room.scss`**:

```scss
.chat-room {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f5f5;

  &__messages {
    flex: 1;
    overflow: hidden;
    padding: 8px 12px;
  }

  &__date-separator {
    text-align: center;
    font-size: 12px;
    color: #9ca3af;
    margin: 12px 0;
  }

  &__input-bar {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 8px 12px;
    padding-bottom: constant(safe-area-inset-bottom);
    padding-bottom: env(safe-area-inset-bottom);
    background: #ffffff;
    border-top: 1px solid #f0f0f0;
  }

  &__textarea {
    flex: 1;
    background: #f5f5f5;
    border-radius: 8px;
    padding: 8px 10px;
    font-size: 14px;
    color: #1f2937;
    max-height: 96px;
  }

  &__load-more {
    text-align: center;
    font-size: 12px;
    color: #9ca3af;
    padding: 8px 0;
  }
}
```

**`chat-bubble.scss`**:

```scss
.chat-bubble {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;

  &--self {
    align-items: flex-end;
  }

  &--other {
    align-items: flex-start;
  }

  &__row {
    display: flex;
    align-items: flex-end;
    gap: 8px;
  }

  &__content {
    max-width: 70%;
    padding: 10px 14px;
    word-break: break-word;
    font-size: 15px;
    line-height: 1.5;
  }

  &__content--self {
    background: #00884b;
    color: #ffffff;
    border-radius: 12px 2px 12px 12px;
  }

  &__content--other {
    background: #f0f0f0;
    color: #1f2937;
    border-radius: 2px 12px 12px 12px;
  }

  &__time {
    font-size: 12px;
    color: #9ca3af;
    margin-top: 4px;
  }

  &__time--self {
    text-align: right;
  }

  &__time--other {
    margin-left: 40px; // 头像 32px + gap 8px
  }
}
```

### 7.4 新增状态字段（`room.tsx`）

```typescript
// 联系人信息（用于 NavBar）
const [contactProfile, setContactProfile] = useState<{ nick: string; avatar: string } | null>(null)

// 历史消息加载
const [nextReqMessageID, setNextReqMessageID] = useState<string | null>(null)
const [hasMoreHistory, setHasMoreHistory] = useState(false)
const [isLoadingMore, setIsLoadingMore] = useState(false)
const isLoadingMoreRef = useRef(false)  // 防止 onScrollToUpper 重复触发
```

### 7.5 `room.config.ts` 变更

```typescript
// 修改前
export default definePageConfig({
  navigationBarTitleText: '聊天',
})

// 修改后
export default definePageConfig({
  navigationStyle: 'custom',
})
```

`navigationStyle: 'custom'` 会完全隐藏系统导航栏，NutUI `NavBar` 接管顶部。必须同时在 `NavBar` 设置 `safeAreaInsetTop={true}` 以处理刘海屏安全区。

### 7.6 TIM SDK 调用变化

**消息列表**：无新增 TIM API 调用，逻辑不变。

**聊天室新增**：
- `timInst.getUserProfile({ userIDList: [targetUserId] })` — 获取联系人 `nick` 和 `avatar`，用于填充 `contactProfile` 状态（NavBar 展示）
- `timInst.getMessageList({ conversationID, nextReqMessageID, count: 20 })` — 历史消息分页。首次无 `nextReqMessageID`，后续传游标。`res.data.isCompleted === true` 时设置 `hasMoreHistory = false`

### 7.7 WeChat Mini Program 平台注意事项

- `navigationStyle: 'custom'` 会让状态栏区域透明，需要 `NavBar safeAreaInsetTop` 处理
- `Textarea autoHeight` 在 weapp 中是原生支持的，H5 行为不保证一致（主目标为 weapp）
- `ScrollView.onScrollToUpper` 默认触发阈值为距顶部 50px，适合上拉加载更多
- TIM `userProfile.avatar` 是腾讯 CDN URL，需要在小程序后台配置域名白名单；开发测试阶段图片不加载时首字母 fallback 自动生效

---

## 8. Success Metrics

以下标准全部满足时，本功能视为实现完成：

1. **视觉一致性**：消息列表每行包含头像、粗体名字、消息预览、时间戳、未读徽章，与 6.1 节 ASCII 示意一致；聊天室顶部有联系人头像和名字，气泡为绿色/灰色双色方案，与 6.2 节一致。
2. **日期分隔符**：同一天内的相邻消息之间无分隔符；跨天的相邻消息之间有正确格式的分隔符（今天/昨天/M月D日/YYYY年M月D日）；消息列表第一条消息前也有分隔符。
3. **历史加载**：初始加载 20 条；历史未全部加载时，滚动到 `ScrollView` 顶部触发 prepend 加载；全部加载完毕后不再发起请求。
4. **多行输入**：`Textarea` 可输入多行内容，高度随内容增加（不超过约 4 行），发送后清空。
5. **自定义导航栏**：聊天室不显示系统"聊天"标题，而是显示联系人名字；点击返回按钮正常调用 `Taro.navigateBack()`。
6. **零 inline styles**：`chat-bubble.tsx`、`list.tsx`、`room.tsx` 均无 `style={{ ... }}` prop，全部样式由 SCSS 类名承载。
7. **构建验证**：`pnpm run build:weapp`（从 `app/` 目录）编译成功，无 TypeScript 错误，无 SCSS 编译错误。
8. **功能回归**：消息列表点击跳转聊天室正常；聊天室接收/发送消息功能与重设计前行为一致；Guest Guard 保护仍然生效。

---

## 9. Open Questions

1. **`Textarea` 组件选择**：本地 `docs/reference/nutui/` 中无 NutUI Textarea 文档，建议使用 Taro 原生 `Textarea`（`import { Textarea } from '@tarojs/components'`），其 `autoHeight` 和 `confirmType` 属性是 WeChat Mini Program 原生支持的。若 NutUI 版本包含 `Textarea` 且提供更好的受控模式，实现时可替换。

2. **NavBar 标题截断**：NutUI `NavBar` 的 `children`（标题区域）宽度有限，联系人名字较长时可能被截断。实现时需测试，必要时为名字加 `max-width + text-overflow: ellipsis`。

3. **历史加载后的滚动位置**：`ScrollView` prepend 消息后，小程序端滚动位置可能跳回顶部（因内容高度变化）。理想行为是保持原视口位置，但 WeChat Mini Program 的 `ScrollView` 不支持精确的 `scrollTop` 预设来抵消高度差。MVP 方案：prepend 后不保持滚动位置，用户需手动滚下来；后续迭代再优化。

4. **联系人头像 URL 白名单**：`conv.userProfile?.avatar` 和 TIM `getUserProfile` 返回的头像 URL 来自腾讯 CDN，需确认该域名已在小程序后台的 downloadFile 合法域名白名单中配置。若未配置，图片无法加载，首字母 fallback 生效（可接受的降级状态）。

5. **Badge overlay vs 独立 Badge**：本设计将 `Badge` 放在时间戳下方（独立 View，右对齐），而非 overlay 头像角标（如 `<Badge value={n}><Avatar/></Badge>`）。若产品评审时偏好角标放在头像上，可通过 NutUI `Badge` 包裹 `Avatar` 的方式实现，布局调整较小。
