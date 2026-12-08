# 首页重设计 — Home Page Redesign

> **Feature**: 将首页改为 BOSS 直聘风格的精致 UI，并将赛事页面合并到首页  
> **Last Updated**: 2026-03-15

---

## 1. Introduction / Overview

当前首页使用简单的 `Cell` 列表展示球队和球员，视觉效果扁平，缺乏层次感。参照 BOSS 直聘的 UI 风格，重设计首页：

- **合并赛事**：将独立的赛事页面内容整合到首页，与球队、球员并列为三个顶部 Tab
- **快捷入口**：在搜索栏下方增加图标快捷入口区（附近球队、今日赛事、热门球员）
- **富卡片列表**：将列表卡片从单行 Cell 升级为 BOSS 风格的多行白色圆角卡片（标题+标签行、副信息行、头像+位置行）
- **精致 UI**：最大化使用 NutUI 组件，最小化自定义 CSS

## 2. Goals

1. 首页视觉对标 BOSS 直聘级别的精致感（圆角卡片、阴影分隔、层次分明）
2. 将赛事列表从独立页面合并到首页，减少底部 Tab 数量
3. 增加快捷功能入口（Grid 图标区），提升信息密度和操作效率
4. 最大化复用 NutUI 组件，自定义 SCSS 控制在最小范围

## 3. User Stories

| # | As a... | I want to... | So that... |
|---|---------|-------------|------------|
| U1 | 用户 | 在首页顶部 Tab 切换赛事/球队/球员 | 无需跳转到另一个页面查看赛事 |
| U2 | 用户 | 看到精致的卡片列表（多行布局、标签、头像） | 快速了解每条记录的关键信息 |
| U3 | 用户 | 通过快捷入口直接访问附近球队/今日赛事/热门球员 | 一键到达常用功能，减少操作步骤 |
| U4 | 用户 | 下拉刷新和上拉加载更多 | 浏览完整数据列表 |
| U5 | 用户 | 在赛事 Tab 内用二级 Tabs 筛选类型 | 按职业/业余/校园分类浏览赛事 |

## 4. Functional Requirements

### 4.1 页面结构（上→下）

```
┌─────────────────────────────┐
│  SearchBar (搜索栏)          │
├─────────────────────────────┤
│  Grid 快捷入口               │
│  [附近球队] [今日赛事] [热门球员] │
├─────────────────────────────┤
│  Tabs: 赛事 | 球队 | 球员     │
├─────────────────────────────┤
│  (赛事Tab内) 二级Tabs:        │
│  全部 | 职业 | 业余 | 校园     │
├─────────────────────────────┤
│  FilterPanel (筛选面板)       │
├─────────────────────────────┤
│  Card List (富卡片列表)        │
│  ┌───────────────────────┐  │
│  │ Title        Tag/Price│  │
│  │ Company · Size · Info │  │
│  │ ┌──┐ ┌──┐             │  │
│  │ │Tag│ │Tag│            │  │
│  │ └──┘ └──┘             │  │
│  │ 👤 Name      Location │  │
│  └───────────────────────┘  │
│  (more cards...)            │
├─────────────────────────────┤
│  AppTabbar (底部导航)         │
│  发现 | 消息 | 我的 | Sample   │
└─────────────────────────────┘
```

### 4.2 顶部 Tabs (一级)

- **Tab 顺序**：赛事 → 球队 → 球员（默认选中"赛事"）
- 使用 NutUI `Tabs` + `Tabs.TabPane`
- 切换 Tab 时：重置筛选条件，首次进入则自动加载数据
- Tab 样式：参考 BOSS 顶部标签的简洁线条底部指示器

### 4.3 搜索栏

- 使用 NutUI `SearchBar`
- placeholder 根据当前 Tab 动态变化：搜索赛事 / 搜索球队 / 搜索球员
- 回车或点击搜索 icon 触发搜索 → 重新加载第 1 页

### 4.4 快捷入口区

- 使用 NutUI `Grid` + `GridItem`（3列）
- 图标使用 `@nutui/icons-react-taro`
- 3 个入口：

| 入口 | 图标 | 行为 |
|------|------|------|
| 附近球队 | `Location` | 切换到球队 Tab + 设置省份筛选（或跳详情） |
| 今日赛事 | `Category` | 切换到赛事 Tab + 筛选今日日期 |
| 热门球员 | `Star` | 切换到球员 Tab + 排序/推荐模式 |

- `Grid` props: `columns={3}`, `square={false}`
- 视觉：每个入口有圆形图标背景 + 文字，参考 BOSS 的彩色圆形图标

### 4.5 赛事 Tab 内二级 Tabs

- 赛事 Tab 内部展示 NutUI `Tabs` 作为二级筛选
- 子 Tab：全部 / 职业 / 业余 / 校园
- 切换二级 Tab 时调用 `getMatches({ competitionType })` 重载数据
- 视觉区分：二级 Tabs 比一级小，可用 `Tabs` 的 `size` 或自定义 `--nutui-tabs-titles-font-size` CSS 变量

### 4.6 FilterPanel

- 保持现有 FilterPanel 组件复用
- 新增 `type: 'match'` 支持（赛事筛选状态：未开始/进行中/已结束）
- 球队/球员筛选保持不变

### 4.7 富卡片列表

列表卡片从 `Cell` 升级为 BOSS 风格的多行富卡片。每种类型卡片布局如下：

#### 4.7.1 球员卡片 (PlayerCard)

```
┌───────────────────────────────┐
│ 王大明                  现役   │  ← realName + Tag(careerStatus)
│ 前锋 | 广东 | 180cm·75kg     │  ← positions | province | metrics
│ ┌────┐ ┌────┐                │
│ │职业 │ │11人│               │  ← Tag(matchTypes) max 3
│ └────┘ └────┘                │
│ 👤 张教练               深圳   │  ← Avatar+user name     city
└───────────────────────────────┘
```

**NutUI 组件映射：**
- 外层：`View` + className + 圆角阴影样式
- 第1行：`Row`+`Col` → 左 name 右 Tag
- 第2行：`View` 文字
- 第3行：`Space` + `Tag`（tag 组）
- 第4行：`Row`+`Col` → 左 Avatar+name 右 location

#### 4.7.2 球队卡片 (TeamCard)

```
┌───────────────────────────────┐
│ 广州恒大 (恒大)        业余注册 │  ← teamName(short) + Tag
│ 广东 | 中超联赛                │  ← province | competition
│ ┌────┐ ┌────────┐            │
│ │业余 │ │有企业主体│           │  ← Tag(registrationTypes)
│ └────┘ └────────┘            │
│ 🏟 Logo/Avatar         广州   │  ← Avatar+stadium    city
└───────────────────────────────┘
```

#### 4.7.3 赛事卡片 (MatchCard — 新组件)

```
┌───────────────────────────────┐
│ 恒大 vs 国安             进行中 │  ← homeShort vs awayShort + Tag(status)
│ 中超联赛 · 第3轮               │  ← competition + round
│ 2026-03-15 19:30 天河体育场    │  ← date time venue
│ 👤 职业                 广州   │  ← Tag(type)          city
└───────────────────────────────┘
```

**共同视觉规范（BOSS 风格）：**
- 白色圆角卡片（`border-radius: 12px`），卡片之间 `12px` 间距
- 轻微 `box-shadow` 或 `border: 1px solid #f0f0f0` 分隔
- 内边距 `padding: 16px`
- 标题行 `font-size: 32px` (16px设计稿)，`font-weight: 600`
- 副信息行 `font-size: 24px` (12px)，`color: #6b7280`
- 右侧标签（Tag）使用 NutUI `Tag`，`type="primary"` 绿色
- 底部行头像 `Avatar size="small"` + 文字 + 右对齐地理位置

### 4.8 数据加载

- **下拉刷新**：`usePullDownRefresh` → 重载当前 Tab 第 1 页
- **上拉加载**：`useReachBottom` → 加载下一页 (page + 1)
- **首次加载**：`useLoad` → 加载默认 Tab（赛事）首页数据
- 每个 Tab 独立维护 page / total / items 状态

### 4.9 底部导航 (AppTabbar)

- 移除"赛事"Tab
- 保留 4 个 Tab：发现 / 消息 / 我的 / 发布动态
- 更新 `app-tabbar.tsx` 中的 `tabs` 数组

## 5. Non-Goals (Out of Scope)

- 地图功能（附近球队快捷入口暂时只做筛选，不做地图页）
- 推荐算法（热门球员暂时用默认排序）
- 赛事详情页改造（保持现有 `pages/match/detail/detail` 不变）
- 匹配页面 `pages/match/match.tsx` 不删除（保留路由，但不再从底部导航进入）
- 动画/转场效果

## 6. Design Considerations

### 6.1 NutUI 组件复用计划

| 区域 | NutUI 组件 | 说明 |
|------|-----------|------|
| 搜索栏 | `SearchBar` | 已有，保持 |
| 顶部 Tabs | `Tabs` + `Tabs.TabPane` | 已有，增加赛事 Tab |
| 快捷入口 | `Grid` + `GridItem` | 3列图标网格 |
| 二级 Tabs | `Tabs` + `Tabs.TabPane` | 赛事内嵌，区别样式 |
| 卡片标签 | `Tag` | 状态、类型标签 |
| 头像 | `Avatar` | 球员/球队头像 |
| 标签组 | `Space` | 包裹多个 Tag 等距排列 |
| 布局 | `Row` + `Col` | 卡片内标题+标签行 |
| 空状态 | `Empty` | 已有 |
| 底部导航 | `Tabbar` | 已有，减少一项 |
| 筛选面板 | 现有 `FilterPanel` | 扩展支持 match |
| 图标 | `@nutui/icons-react-taro` | Grid 入口图标 |

### 6.2 最小自定义 CSS

仅需新增：
1. **卡片容器样式**：`.card` — 白色圆角+阴影+内边距+间距（~6行 SCSS）
2. **快捷入口图标背景**：`.grid-icon` — 圆形彩色背景（~4行 SCSS）
3. **页面背景**：`.page` — `background: #f5f5f5` 灰色底色突出白色卡片
4. **文字层级**：复用全局 CSS 变量和 NutUI 的排版默认值

预计新增 SCSS 不超过 40 行。

### 6.3 视觉参考（对标 BOSS 截图）

| BOSS 元素 | TiFo 对应 |
|-----------|-----------|
| 顶部搜索栏 | `SearchBar` |
| 圆形图标快捷入口行 | `Grid` 3列（附近球队/今日赛事/热门球员）|
| 白色圆角卡片列表 | 自定义 `.card` 容器包裹内容 |
| 卡片内标题+薪资 | Row+Col（左 title 右 Tag） |
| 卡片内公司信息行 | 文字行（灰色副标题） |
| 卡片内标签行 | Space + Tag |
| 卡片内头像+位置行 | Row+Col（左 Avatar+name 右 location） |
| 底部 Tabbar | NutUI `Tabbar` 4 项 |

## 7. Technical Considerations

### 7.1 状态管理

```typescript
// 每个 Tab 独立的分页状态
type TabType = 'match' | 'team' | 'player'

// Match 相关
const [matches, setMatches] = useState<Match[]>([])
const [matchPage, setMatchPage] = useState(1)
const [matchTotal, setMatchTotal] = useState(0)
const [compType, setCompType] = useState('')  // 赛事二级筛选

// Team 和 Player 保持现有状态
```

### 7.2 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `pages/home/home.tsx` | 修改 | 增加赛事Tab、Grid入口、MatchCard、二级Tabs |
| `pages/home/home.scss` | 修改 | 新增卡片容器+Grid图标样式 |
| `components/player-card/player-card.tsx` | 修改 | 从 Cell 升级为富卡片布局 |
| `components/team-card/team-card.tsx` | 修改 | 从 Cell 升级为富卡片布局 |
| `components/match-card/match-card.tsx` | **新增** | 赛事富卡片组件 |
| `components/filter-panel/filter-panel.tsx` | 修改 | 新增 match 类型支持 |
| `components/app-tabbar/app-tabbar.tsx` | 修改 | 移除赛事 Tab |
| `app.config.ts` | 不变 | match 页面路由保留（detail 仍需要）|

### 7.3 组件依赖

```
HomePage
├── SearchBar (NutUI)
├── Grid + GridItem (NutUI) — 新增
├── Tabs + TabPane (NutUI) — 扩展为3 Tab
│   └── (赛事Tab内) Tabs + TabPane — 新增二级
├── FilterPanel (现有组件)
├── PlayerCard (改造)
│   ├── Row, Col (NutUI)
│   ├── Tag (NutUI)
│   ├── Avatar (NutUI)
│   └── Space (NutUI)
├── TeamCard (改造)
│   └── (同上)
├── MatchCard (新组件)
│   └── (同上)
├── EmptyState (现有)
└── AppTabbar (改造 — 4 Tab)
```

## 8. Success Metrics

1. 首页视觉与 BOSS 截图风格一致（多行富卡片、圆角阴影、快捷入口区）
2. 赛事列表在首页正常展示并支持二级类型筛选
3. 底部 Tabbar 减少到 4 个
4. 自定义 SCSS 不超过 50 行（其余全部由 NutUI 组件 props + CSS 变量完成）
5. 下拉刷新 + 无限滚动正常工作
6. `pnpm run build:weapp` 编译成功无错误

## 9. Open Questions

1. ~~快捷入口的图标颜色方案？~~ **已确认**：统一使用 TiFo 主题色（`$color-primary: #00884b`），图标背景用 `$color-primary-light-pressed: #e0f5ea`，图标颜色用 `$color-primary-icon: #00a85c`
2. ~~Sample Tab 是否会一直保留？~~ **已确认**：保留，改名为「发布动态」
3. 卡片点击后的交互：当前是 `navigateTo` 跳转详情页，是否保持不变？
