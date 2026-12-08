# "我的"页面改版 — 实现任务列表

> **Feature**: profile-redesign
> **Created**: 2026-03-15
> **Design Doc**: [design.md](design.md)

---

## Tasks

### Phase 1: 档案评分工具函数

**Status**: Not Started
**Progress**: 0/3 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 1.0 实现 `calcProfileScore()` 纯函数
  - **Relevant Documentation:**
    - `docs/features/profile-redesign/design.md` — 4.8 节评分算法定义，16 个字段及权重
    - `app/docs/AGENTS.md` — App 架构概览和路径别名
    - `AGENTS.md` — 项目整体架构、测试命令
  - [ ] 1.1 在 `src/utils/helpers.ts` 中添加 `calcProfileScore(profile: PlayerProfile): number` 函数
    - 输入: `PlayerProfile | null`，输出: `number`（0-100 整数）
    - 按 design.md 4.8 节的权重表逐字段检查是否已填：
      - 标量字段（如 `realName`、`gender`）：值为 truthy 即视为已填
      - 数组字段（如 `matchTypes`、`positions`）：解析后非空数组即视为已填（注意可能是 JSON 字符串，使用已有的 `parseJsonArray` 辅助函数）
    - 若 `profile` 为 null 返回 0
    - 在文件顶部 import `PlayerProfile` 类型
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.2 为 `calcProfileScore` 编写单元测试
    - 在 `src/utils/helpers.spec.ts`（若已存在则追加，否则新建）中添加测试用例：
      - null 输入返回 0
      - 全部字段已填返回 100
      - 仅 `realName` 已填返回 10
      - 数组字段为空数组返回 0 分，非空数组加分
    - 运行 `pnpm test` 确认通过
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.3 创建阶段完成摘要
    - 创建 `docs/tasks/TASK-1.0-PROFILE-SCORE-FUNCTION-COMPLETION-SUMMARY.md`
    - 包含：实现内容、关键文件、测试结果
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

> **并行说明**: 1.1 和 1.2 为顺序执行（1.2 依赖 1.1 的函数实现）。Phase 1 整体可与 Phase 2 中的 2.1（样式）并行，因为它们修改不同文件。

---

### Phase 2: 页面 UI 重写

**Status**: Not Started
**Progress**: 0/5 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 2.0 重写 `profile.scss` 样式文件
  - **Relevant Documentation:**
    - `docs/features/profile-redesign/design.md` — 4.2-4.7 节 UI 规范、6.1 视觉规范
    - `app/docs/AGENTS.md` — 设计宽度 375px、pxtransform 规则
    - `AGENTS.md` — NutUI 样式约定（不覆盖 nut-* 组件样式）
  - [ ] 2.1 重写 `src/pages/profile/profile.scss`，删除所有旧样式，写入以下新样式模块
    - **`.profile-page`**: 基本容器，`min-height: 100vh`、`background: #f5f5f5`、`padding-bottom: 120px`
    - **`.profile-header`**: 渐变色头部区域
      - `background: linear-gradient(135deg, #43b89c, #5ec6a0)`
      - `border-radius: 0 0 16px 16px`
      - `padding: 40px 20px 20px`（顶部留出状态栏空间）
    - **`.profile-header__info`**: 头像行，flex 布局，`align-items: center`，`gap: 12px`
    - **`.profile-header__avatar`**: 头像外框，`width: 60px`、`height: 60px`、`border: 2px solid #fff`、`border-radius: 50%`、`overflow: hidden`
    - **`.profile-header__name`**: 白色粗体 18px
    - **`.profile-header__score`**: 白色半透明(`rgba(255,255,255,0.8)`) 13px，可点击光标
    - **`.profile-header__shortcuts`**: 3 等分快捷入口行，`display: flex`、`margin-top: 20px`
    - **`.profile-header__shortcut-item`**: flex 列居中，白色图标 24px + 白色文字 12px、`opacity: 0.9`，active 态 `opacity: 0.7`
    - **`.profile-banner`**: 白色圆角卡片（12px），`margin: 12px`、`padding: 16px`、flex 布局（左-中-右）
    - **`.profile-banner__icon`**: 绿色装饰球 40px
    - **`.profile-banner__text`**: 标题 15px `#333` + 副标题 12px `#999`
    - **`.profile-banner__btn`**: 绿色圆角小按钮样式
    - **`.profile-section`**: 功能宫格容器卡片，白色圆角 12px、`margin: 0 12px 12px`、`padding: 12px 0`
    - **`.profile-section__title`**: 标题 15px bold `#333`、`padding: 0 16px 8px`
    - **`.profile-logout`**: 退出登录卡片，白色圆角 12px、`margin: 12px`、`padding: 16px`、`text-align: center`、红色 `#ff4d4f` 文字
    - **`.profile-guest`**: 游客模式容器，白色圆角 12px、`margin: 12px`、`padding: 24px 16px`、居中文案 + 按钮
    - **注意**: 不要在 SCSS 中覆盖 NutUI 组件（`nut-*`）的样式
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

- [ ] 3.0 重写 `profile.tsx` 组件
  - **Relevant Documentation:**
    - `docs/features/profile-redesign/design.md` — 全文，特别是 4.1-4.9 功能要求和 6.2 NutUI 组件清单
    - `app/docs/AGENTS.md` — useDidShow 生命周期、Zustand store 用法、服务调用模式
    - `docs/reference/nutui/AGENTS.md` — NutUI 版本说明（v3.0.x）
    - `AGENTS.md` — 路由、guest guard、request layer
  - [ ] 3.1 定义宫格配置数据结构
    - 在 `profile.tsx` 顶部（组件函数外）定义类型和配置常量：
    - ```typescript
      type GridItem = {
        key: string
        label: string
        icon: React.ComponentType<{ size?: number; color?: string }>
        action: 'navigate' | 'submit' | 'toast'
        url?: string          // action='navigate' 时的跳转路径
        toastMsg?: string     // action='toast' 时的提示文案
      }
      ```
    - 定义 3 组配置（删除旧的 `SECTIONS` 和 `getSummary`）：
      - `PLAYER_MAIN_GRID: GridItem[]` — 比赛与位置(Play)、我的状态图(Image)、职业经历(List)、高光与求职(Star)
      - `PLAYER_OTHER_GRID: GridItem[]` — 教育与地区(Location)、提交审核(CheckChecked)、账号安全(ShieldCheck)、隐私设置(Eye)、通知提醒(Notice)、意见反馈(Feedback)
      - `TEAM_MAIN_GRID: GridItem[]` — 编辑球队(Edit)、我的状态图(Image)、发布赛事(Add)、球员招募(UserAdd)
      - `TEAM_OTHER_GRID: GridItem[]` — 提交审核(CheckChecked)、账号安全(ShieldCheck)、隐私设置(Eye)、通知提醒(Notice)、意见反馈(Feedback)
      - `ADMIN_MAIN_GRID: GridItem[]` — 管理后台(Setting)、审核列表(Articles)、我的状态图(Image)
      - `ADMIN_OTHER_GRID: GridItem[]` — 账号安全(ShieldCheck)、通知提醒(Notice)、意见反馈(Feedback)
    - 预留入口的 `action` 设为 `'toast'`，`toastMsg` 设为 `'敬请期待'`
    - **NutUI 图标 import**: 从 `@nutui/icons-react-taro` 导入所需图标:
      `Message, Order, StarFill, Play, Image as ImageIcon, List, Star, Location, CheckChecked, ShieldCheck, Eye, Notice, Feedback, Edit, Setting, Articles, Add, UserAdd`
      - 注意 `Image` 与 Taro `Image` 冲突，import as `ImageIcon`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.2 实现渐变色头部区域
    - 替换旧的 `<Cell>` 头部为自定义布局：
    - ```tsx
      <View className="profile-header">
        <View className="profile-header__info">
          {/* Avatar */}
          <View className="profile-header__avatar">
            {avatarUrl
              ? <Avatar size="large" url={avatarUrl} />
              : <Avatar size="large" background={getAvatarColor(displayName)}>
                  {getAvatarInitial(displayName)}
                </Avatar>}
          </View>
          {/* Name + Score */}
          <View>
            <Text className="profile-header__name">{displayName}</Text>
            {userType === 1 && !isGuest ? (
              <Text
                className="profile-header__score"
                onClick={() => Taro.navigateTo({ url: '/pages/player/edit/basic/basic' })}
              >
                档案评分{calcProfileScore(profile)}分，建议完善 &gt;
              </Text>
            ) : isGuest ? (
              <Text className="profile-header__score">登录后查看完整功能</Text>
            ) : null}
          </View>
        </View>
        {/* 快捷入口（非游客时显示） — 见 3.3 */}
      </View>
      ```
    - import `calcProfileScore` from `@/utils/helpers`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.3 实现快捷入口行
    - 在 `profile-header` 内部、`profile-header__info` 下方（仅非游客时渲染）：
    - ```tsx
      {!isGuest && (
        <View className="profile-header__shortcuts">
          <View className="profile-header__shortcut-item"
            onClick={() => Taro.navigateTo({ url: '/pages/chat/list/list' })}>
            <Message size={24} color="#fff" />
            <Text>消息</Text>
          </View>
          <View className="profile-header__shortcut-item"
            onClick={() => Taro.navigateTo({ url: '/pages/match/match' })}>
            <Order size={24} color="#fff" />
            <Text>赛事报名</Text>
          </View>
          <View className="profile-header__shortcut-item"
            onClick={() => Taro.showToast({ title: '敬请期待', icon: 'none' })}>
            <StarFill size={24} color="#fff" />
            <Text>收藏</Text>
          </View>
        </View>
      )}
      ```
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.4 实现推广 Banner 卡片
    - 位于头部下方，仅 `userType === 1 && !isGuest` 时渲染：
    - ```tsx
      <View className="profile-banner" onClick={() => Taro.switchTab?.({ url: '/pages/home/home' }) || Taro.navigateTo({ url: '/pages/home/home' })}>
        <View className="profile-banner__icon">⚽</View>
        <View className="profile-banner__text">
          <Text className="profile-banner__title">球队在找你</Text>
          <Text className="profile-banner__subtitle">千万球队的选择</Text>
        </View>
        <View className="profile-banner__btn">查看推荐</View>
      </View>
      ```
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - **Parallel Group A** (3.5 和 3.6 互不依赖，仅依赖 3.1-3.4 完成):
    - [ ] 3.5 实现常用功能 + 其他功能宫格区域
      - 创建一个内部辅助函数 `renderGridSection(title: string, items: GridItem[])`：
        - NutUI 3.x `Grid.Item` API：`text` prop (string|ReactNode) 显示文字标签，图标通过 **children** 传入
        - ```tsx
          function renderGridSection(title: string, items: GridItem[]) {
            return (
              <View className="profile-section">
                <Text className="profile-section__title">{title}</Text>
                <Grid columns={4} gap={0}>
                  {items.map(item => {
                    const Icon = item.icon
                    return (
                      <Grid.Item key={item.key} text={item.label}
                        onClick={() => {
                          if (item.action === 'navigate' && item.url) {
                            Taro.navigateTo({ url: item.url })
                          } else if (item.action === 'submit') {
                            handleSubmit()
                          } else {
                            Taro.showToast({ title: item.toastMsg || '敬请期待', icon: 'none' })
                          }
                        }}
                      >
                        <Icon size={28} color="#333" />
                      </Grid.Item>
                    )
                  })}
                </Grid>
              </View>
            )
          }
          ```
      - 根据 `userType` 选择对应的 grid 配置，渲染两组宫格：
        - ```tsx
          {renderGridSection('常用功能', mainGridItems)}
          {renderGridSection('其他功能', otherGridItems)}
          ```
      - `mainGridItems` / `otherGridItems` 由 `userType` 决定（用变量或 switch）
      - import `Grid` from `@nutui/nutui-react-taro`
      - **NutUI 3.x Grid API**: `Grid` props: `columns`, `gap`, `center`, `square`, `reverse`, `direction`. `Grid.Item` props: `text` (label), children (icon). 无 `icon` prop。
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
    - [ ] 3.6 实现游客模式视图
      - 当 `isGuest` 为 true 时，头部仍显示（头像 "游"、昵称 "游客"、评分行显示 "登录后查看完整功能"）
      - 头部下方不显示 banner 和宫格，替代为：
      - ```tsx
        <View className="profile-guest">
          <Text>登录后可查看档案、聊天和状态图功能</Text>
          <Button type="primary" block onClick={() => Taro.reLaunch({ url: '/pages/launch/launch' })}>
            前往登录
          </Button>
        </View>
        ```
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
  - [ ] 3.7 实现退出登录区域（Parallel Group A 完成后）
    - 在宫格下方（或游客视图下方），非游客且有 token 时渲染：
    - ```tsx
      <View className="profile-logout" onClick={() => {
        Taro.showModal({
          title: '确认退出',
          content: '确定要退出登录吗？',
          success: (res) => { if (res.confirm) handleLogout() }
        })
      }}>
        <Text>退出登录</Text>
      </View>
      ```
    - 使用 `Taro.showModal` 替代 NutUI Dialog，更轻量且跨平台兼容
    - 保留现有 `handleLogout` 逻辑 (`clearAuth()` + `reLaunch`)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.8 清理旧代码并整合
    - 删除旧的 `SECTIONS` 常量和 `getSummary()` 函数
    - 删除旧 imports: `Cell`、未使用的图标
    - 确保新 imports 完整: `Grid`、所有新图标、`calcProfileScore`
    - 确保 `useDidShow` 中 `getMyPlayer()` 逻辑保留（球员需要 profile 数据计算评分）
    - 确保 `handleSubmit` 逻辑保留（其他功能宫格中"提交审核"会调用）
    - 对球队用户: 在 `useDidShow` 中无特殊加载（沿用现有逻辑，无 team profile fetch）
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.9 创建阶段完成摘要
    - 创建 `docs/tasks/TASK-3.0-PROFILE-UI-REWRITE-COMPLETION-SUMMARY.md`
    - 包含：实现内容、关键文件修改、NutUI 组件用法、角色差异
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 3: 验证与构建

**Status**: Not Started
**Progress**: 0/3 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 4.0 构建验证与最终检查
  - **Relevant Documentation:**
    - `docs/features/profile-redesign/design.md` — 第 8 节 Success Metrics
    - `AGENTS.md` — 构建命令 `pnpm run build:weapp`
  - [ ] 4.1 运行单元测试
    - `cd app && pnpm test` — 确认所有测试通过（包括 Phase 1 新增的评分函数测试）
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.2 运行 WeChat 构建
    - `cd app && pnpm run build:weapp` — 确认无编译错误
    - 检查构建输出中是否有与 profile 页相关的警告或错误
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.3 创建阶段完成摘要
    - 创建 `docs/tasks/TASK-4.0-PROFILE-REDESIGN-VERIFICATION-COMPLETION-SUMMARY.md`
    - 包含：测试结果、构建结果、已验证的 success metrics 清单
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

## 跨阶段并行说明

| 并行组 | 可并行的任务 | 前置依赖 |
|--------|-------------|---------|
| Cross-Phase A | Phase 1 (1.1 评分函数) 与 Phase 2 (2.1 样式重写) | 无依赖，修改不同文件 |
| Phase 2 Parallel Group A | 3.5 (宫格区域) 与 3.6 (游客视图) | 3.1-3.4 完成（组件骨架和头部） |
| Sequential | 3.7 退出登录 → 3.8 清理整合 | Parallel Group A 完成 |
| Sequential | Phase 3 所有任务 | Phase 1 + Phase 2 全部完成 |

## NutUI 图标映射表

供实现时参考，所有图标均从 `@nutui/icons-react-taro` 导入：

| 功能 | 图标组件名 | 用途 |
|------|-----------|------|
| 消息 | `Message` | 快捷入口 |
| 赛事报名 | `Order` | 快捷入口 |
| 收藏 | `StarFill` | 快捷入口 |
| 比赛与位置 | `Play` | 球员常用宫格 |
| 我的状态图 | `ImageIcon` (`Image` as alias) | 常用宫格 |
| 职业经历 | `List` | 球员常用宫格 |
| 高光与求职 | `Star` | 球员常用宫格 |
| 教育与地区 | `Location` | 球员其他宫格 |
| 提交审核 | `CheckChecked` | 其他宫格 |
| 账号安全 | `ShieldCheck` | 其他宫格 |
| 隐私设置 | `Eye` | 其他宫格 |
| 通知提醒 | `Notice` | 其他宫格 |
| 意见反馈 | `Feedback` | 其他宫格 |
| 编辑球队 | `Edit` | 球队常用宫格 |
| 管理后台 | `Setting` | 管理员常用宫格 |
| 审核列表 | `Articles` | 管理员常用宫格 |
| 发布赛事 | `Add` | 球队常用宫格 |
| 球员招募 | `UserAdd` | 球队常用宫格 |
