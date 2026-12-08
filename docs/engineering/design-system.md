# 设计规范 — 踢否 TiFo Design System

**版本**: V1.2
**最后更新**: 2026年3月

---

## 一、设计理念

**主题**: 绿茵场 + 金杯 (Green Field)

以足球场的绿色为主色调，传达活力、竞技与自然的运动精神。绿色代表草坪与成长，白色保持界面清爽，整体风格专业而不沉闷。

---

## 二、色彩系统

### 主色板

源文件：`app/src/styles/tifo-variables.scss`

扩展色板与推荐用法见：`docs/engineering/theme-palette.md`

| Token (Sass) | 色值 | CSS 变量 | 用途 |
|---|---|---|---|
| `$color-primary` | `#00884b` | `--tifo-color-primary` | 主按钮、品牌色、自己的聊天气泡 |
| `$color-primary-stop-1` | `#00a85c` | `--tifo-color-primary-stop-1` | 渐变起点 |
| `$color-primary-stop-2` | `#006d3c` | `--tifo-color-primary-stop-2` | 渐变终点 |
| `$color-primary-pressed` | `#005c32` | `--tifo-color-primary-pressed` | 按下态 |
| `$color-primary-disabled` | `#c2c4cc` | `--tifo-color-primary-disabled` | 禁用态 |
| `$color-primary-disabled-special` | `#a3dfc0` | `--tifo-color-primary-disabled-special` | 特殊禁用态 |
| `$color-primary-light-pressed` | `#e0f5ea` | `--tifo-color-primary-light-pressed` | 浅色按下态 |
| `$color-primary-icon` | `#00a85c` | `--tifo-color-primary-icon` | 图标色 |
| `$color-primary-icon-disabled` | `#dadce0` | `--tifo-color-primary-icon-disabled` | 图标禁用色 |

渐变：

```scss
$color-primary-gradient-1: linear-gradient(135deg, #00a85c 0%, #006d3c 100%);
```

### 中性色

| Token | 色值 | 用途 |
|---|---|---|
| `--color-white` | `#FFFFFF` | 卡片背景、他人聊天气泡 |
| `--color-gray-100` | `#F5F5F5` | 页面底色、输入框背景 |
| `--color-gray-200` | `#E8E8E8` | 分割线、边框 |
| `--color-gray-400` | `#999999` | 辅助文字、placeholder |
| `--color-gray-600` | `#555555` | 次要文字 |
| `--color-gray-800` | `#222222` | 正文文字 |
| `--tifo-color-inactive` | `#7d7e80` | TabBar 非活动态 |

### 状态色

| Token | 色值 | 用途 |
|---|---|---|
| `--color-accent-green` | `#1DB954` | 审核通过、在线状态 |
| `--color-accent-red` | `#E8003D` | 审核驳回、错误、退出 |
| `--color-accent-yellow` | `#F5C518` | 待审核、警告 |

> 状态色仅用于状态指示，不用于大面积装饰。

---

## 三、排版

### 字体

- **主字体**: 系统默认 Sans-serif（iOS: PingFang SC，Android: Noto Sans CJK）
- **数字/英文**: 优先使用等宽或半等宽字体以强化运动感

### 字号（rpx，设计稿750px）

| 级别 | 大小 | 字重 | 用途 |
|---|---|---|---|
| Display | 72rpx | 800 | Logo、大标题 |
| H1 | 48rpx | 700 | 页面主标题 |
| H2 | 36rpx | 600 | 区块标题 |
| H3 | 30rpx | 600 | 卡片标题、姓名 |
| Body | 28rpx | 400 | 正文 |
| Caption | 24rpx | 400 | 辅助信息、标签 |
| Micro | 20rpx | 400 | 时间戳、角标 |

---

## 四、组件规范

### 按钮

**尺寸规范** (NutUI CSS 变量覆盖，定义在 `app.scss`)：

| 尺寸 | 高度 | 圆角 | 字号 | 内边距 | 用途 |
|------|------|------|------|--------|------|
| xlarge | 48px | 12px | 16px | 0 24px | 登录、核心 CTA |
| large | 44px | 10px | 15px | 0 16px | 页面底部操作（发起私聊、提交审核） |
| default | 36px | 8px | 14px | 0 14px | 表单确认、次要操作 |
| small | 28px | 6px | 12px | 0 10px | 聊天发送、筛选器按钮 |
| mini | 24px | 4px | 11px | 0 8px | 紧凑场景 |

**类型规范** (颜色跟随 TiFo 主题变量)：

| 类型 | 背景 | 文字 | 用途 |
|------|------|------|------|
| `primary` | 品牌绿 `#0b7a48` | `#fff` | 主操作（登录、提交、发起私聊） |
| `default` | 透明 | 深绿 `#14352a` | 取消、清除、次要 |
| `danger` | 暖橙 `#d96a1d` | `#fff` | 退出登录、危险操作 |
| `info` | 天空蓝 `#8fc7ff` | `#fff` | 信息性操作（保留但不常用） |
| disabled | — | — | 跟随各类型自动变灰 |

### 卡片

```
背景: #FFFFFF
边框: none
圆角: 16rpx
阴影: 0 2px 12px rgba(0,0,0,0.08)
内边距: 32rpx
```

### 输入框

```
背景: #F5F5F5
圆角: 12rpx
高度: 80rpx
边框: 2px solid transparent
聚焦边框: 2px solid $color-primary (#00884b)
```

### 聊天气泡

```
自己:   背景 #00884b  文字 #FFFFFF  圆角 18px 4px 18px 18px
对方:   背景 #FFFFFF  文字 #1f2937  圆角 4px 18px 18px 18px  阴影 0 1px 2px rgba(0,0,0,0.08)
```

### 标签 / Badge

```
审核通过: 背景 rgba(29,185,84,0.12)  文字 #1DB954
待审核:   背景 rgba(245,197,24,0.12) 文字 #B8920A
已驳回:   背景 rgba(232,0,61,0.12)   文字 #E8003D
```

### 编辑页卡片分区模式（Edit Page Card-Section Pattern）

*Updated: 2026-03-29*

所有球员编辑页（5 个子页面）使用统一的卡片分区布局，由共享组件和样式文件驱动。

**共享组件：**

| 组件 | 路径 | 用途 |
|---|---|---|
| `EditSection` | `app/src/pages/profile/player/edit/EditSection.tsx` | 卡片容器，包含图标 + 标题的 header |
| `EditHint` | 同上（命名导出） | 绿色调提示栏，用于解释性文字 |

**共享样式：** `app/src/pages/profile/player/edit/edit-page.scss`

**视觉规范：**

```
页面底色: #f5f5f5 (灰色背景)
卡片:     背景 #fff, 圆角 12px, 内边距 16px, 间距 12px
Section Header: flex 布局, 图标 + 标题 (16px/600), 可选副标题右对齐
Hint 栏:  背景 #f0f9f4 (浅绿), 圆角 8px, 图标 + 文字 (13px/#666)
Chip 布局: flex-wrap, gap 10px
```

**使用方式：**

```tsx
import EditSection, { EditHint } from './EditSection'
import { IconFootball, IconShieldCheck } from '@/components/icons/tifo-icons'

<View className="edit-page">
  <EditSection icon={<IconFootball size={20} color="#00884b" />} title="位置信息">
    <Form>{/* NutUI Form items */}</Form>
  </EditSection>

  <EditHint
    icon={<IconShieldCheck size={16} color="#00884b" />}
    text="选择你擅长的位置，便于球队了解你"
  />
</View>
```

每个编辑页在 `edit-page` 根容器内，将 NutUI `Form` 嵌套在 `EditSection` 卡片中。共享 SCSS 重置了 NutUI Form 的默认内边距和分割线，使表单项与卡片布局无缝融合。

---

## 五、页面风格指引

### 首页 / 登录页

- 主色绿色渐变作为品牌视觉
- Logo 搭配白色文字
- 按钮使用主色区分球员/球队身份

### 列表页

- 白色卡片在浅灰（`#F5F5F5`）底色上
- 过滤 chip：默认白底灰字，选中主色底白字

### 详情页

- Header 使用主色或白色背景
- 内容区白色卡片分组

### 管理后台

- Tab bar 主色下划线指示器
- 审核操作：通过按钮主色，驳回按钮红色

### 状态名片

- 模板配色以主色为基调
- 水印"踢否"统一使用白色半透明

---

## 六、图标与图形

*Updated: 2026-03-29*

### 图标技术方案：Image + SVG data-URI

微信小程序 WXML 不支持 `<svg>` 元素，也不支持 CSS 内联 `@font-face` 引用本地字体文件。经比较，项目采用 **Image 组件 + SVG data-URI** 方案作为自定义图标的标准实现。

#### 方案对比

| 方案 | 优势 | 劣势 | 适用场景 |
|------|------|------|----------|
| **Image + SVG data-URI**（当前方案） | ① 零依赖，纯组件；② 支持多色和动态 `color`/`size` props；③ 不产生网络请求；④ 不增加包体积（SVG 字符串极小） | 需手写 SVG 路径 | 自定义业务/品牌图标 |
| `taro-iconfont-cli` | 一键从 iconfont.cn 生成组件，支持多色 | 额外依赖（最后更新 2021），需 iconfont.cn 账号，Taro 4 兼容性待验证 | 大量通用图标 |
| CSS `@font-face` + base64 字体 | 传统 Web 方式 | 仅单色；base64 字体体积大；小程序需 `loadFontFace` 或手动 base64 | 不推荐 |
| 本地 PNG/SVG 图片文件 | 简单直观 | 无法通过 CSS 改色；图片多时增大包体积（2MB 限制） | 多色固定图形（hero 插图等） |

#### 实现原理

```
SVG 字符串 → encodeURIComponent → data:image/svg+xml,{encoded} → <Image src={...} />
```

- `SvgImg` 辅助组件：`app/src/components/icons/tifo-icons.tsx` 中定义，将 SVG 字符串包装为 `data:image/svg+xml` URI 传给 Taro `<Image>`
- CSS 变量映射：由于 data-URI 中的 SVG 无法读取运行时 CSS 变量，组件内维护 `CSS_VAR_MAP` 将 `var(--tifo-color-*)` 映射为 hex 值
- 布局一致性：每个图标外层用 `<View>` 包裹，提供 `inline-flex` + `flexShrink: 0`

#### 新增图标步骤

1. 在 `app/src/components/icons/tifo-icons.tsx` 中新增导出函数
2. 遵循两种设计风格之一（见下表）
3. 接受 `{ size?: number; color?: string }` props
4. 用 `SvgImg` 辅助组件渲染

### TiFo 自定义图标集（运动徽章风 — Sports Badge Style）

NutUI 内置图标已**不再使用**。项目使用完全自定义的 SVG 图标集，源文件位于 `app/src/components/icons/tifo-icons.tsx`。

**设计语言：**

图标分为两大类别，形成统一的运动徽章视觉风格：

| 类别 | 风格 | 填充方式 | 代表图标 |
|---|---|---|---|
| 核心运动图标 | Filled Badge | 品牌色填充 + 白色细节描边 | Trophy, Shield, Jersey, Football, ShieldCheck, Medal, Whistle |
| 功能图标 | Bold Outline | 2.5px 粗描边，无填充 | Message, Edit, Search, Location, Star, Card, List, Settings 等 |

**核心运动图标（Filled Badge Style）：**

- `IconTrophy` — 比赛/赛事（奖杯 + 白色星形细节）
- `IconShield` — 球队（盾牌 + 白色十字条纹）
- `IconJersey` — 球员（球衣 + 白色 V 领和号码）
- `IconFootball` — 比赛与位置（足球 + 白色缝线）
- `IconShieldCheck` — 账户安全（盾牌 + 白色勾选）
- `IconMedal` — 亮点与生涯（奖牌 + 白色内圆）
- `IconWhistle` — 发布比赛（哨子 + 白色内圆）

**功能图标（Bold 2.5px Stroke）：**

- `IconMessage`, `IconEdit`, `IconSearch`, `IconLocation`, `IconCheck`, `IconEye`, `IconBell`, `IconFeedback`, `IconAdd`, `IconUserAdd`, `IconSettings`, `IconDocument`, `IconCard`, `IconList`, `IconStar`, `IconStarFill`, `IconUpload`, `IconBriefcase`, `IconGraduation`, `IconMatchReg`

**组件 API：**

每个图标均为 React 组件，接受 `size`（number，默认 16 或 24）和 `color`（string，默认 `currentColor`）两个可选 props。所有图标外层包裹 `Wrap` 组件，提供 `inline-flex` + `flexShrink: 0` 的一致布局行为。

```tsx
import { IconTrophy, IconEdit } from '@/components/icons/tifo-icons'

// 核心运动图标 — 使用品牌色
<IconTrophy size={20} color="#00884b" />

// 功能图标 — 继承父级颜色或指定色值
<IconEdit size={18} color="#666" />
```

**使用规则：**

1. **禁止使用 NutUI 图标**（`@nutui/icons-react-taro`）— 全部替换为 TiFo 自定义图标
2. 核心运动图标始终搭配品牌色（`#00884b` / `$color-primary`），白色细节由图标内部硬编码
3. 功能图标通过 `color` prop 适配上下文色值（主色、灰色、白色等）
4. 新增图标须遵循现有设计语言：运动概念用 Filled Badge 风格，功能概念用 Bold 2.5px Stroke 风格

### 其他图形

- 足球六边形图案可作为装饰性背景元素（低对比度，仅作纹理）
- 头像占位图：主色圆形 + 白色首字母

---

## 七、间距系统

基础单位：`8rpx`

| Token | 值 | 用途 |
|---|---|---|
| `space-1` | 8rpx | 最小间距 |
| `space-2` | 16rpx | 标签间距 |
| `space-3` | 24rpx | 组件内间距 |
| `space-4` | 32rpx | 卡片内边距 |
| `space-6` | 48rpx | 区块间距 |
| `space-8` | 64rpx | 页面级间距 |

---

## 八、动效

- 过渡时长：`200ms`，缓动函数 `ease-out`
- 按钮点击：轻微缩放 `scale(0.97)`
- 页面切换：Taro 默认滑动，不额外定制
- 禁止使用复杂动画，保持克制

---

## 九、UI 框架

**库**: `@nutui/nutui-react-taro` v2.x（NutUI React — Taro 官方推荐组件库）

### 配置

**按需引入**（`babel.config.js`）:
```js
['import', {
  libraryName: '@nutui/nutui-react-taro',
  libraryDirectory: 'dist/esm',
  style: true,
  camel2DashComponentName: false,
}, '@nutui/nutui-react-taro']
```

**Sass 变量注入**（`config/index.ts`，mini 和 h5 均已配置）:
```js
sassLoaderOption: {
  additionalData: `@import "@nutui/nutui-react-taro/dist/styles/variables.scss";`,
  // tifo-variables.scss also injected via resource array
}
```

### 使用示例

```tsx
import { Button, Cell, Form } from '@nutui/nutui-react-taro'
```

无需手动引入样式文件，babel-plugin-import 自动处理。

### 主题定制

*Updated: 2026-03-29*

通过 `app/src/styles/tifo-variables.scss` 覆盖 NutUI 的 Sass 变量。该文件通过 `app/config/index.ts` 的 `sassLoaderOption.resource` 全局注入，不使用 `!default` 以确保覆盖 NutUI 默认值。

CSS 自定义属性在 `app/src/app.scss` 中从 Sass 变量桥接到 `--tifo-*` 命名空间，供运行时使用。

#### NutUI 语义 Token 覆盖系统

项目通过两个机制将 NutUI 内置的语义 token 映射到 TiFo 自身的调色板，使 NutUI 组件在运行时自动呈现 TiFo 主题，无需逐组件覆盖：

**1. Sass 变量覆盖（`tifo-variables.scss`）**

在编译期覆盖 NutUI 的语义别名变量，将其默认的红色、蓝色、灰色等映射到 TiFo 调色板：

| Sass 变量 | 映射目标 | 说明 |
|---|---|---|
| `$color-info` | TiFo 主色绿 | 替换 NutUI 默认蓝色 |
| `$color-success` | TiFo 成功绿 | 审核通过、操作成功 |
| `$color-warning` | TiFo 警告黄 | 待审核、警示状态 |
| `$color-danger` | TiFo 危险红 | 错误、驳回操作 |
| `$color-background` | TiFo 暖白底色 | 全局页面背景 |
| `$color-border` | TiFo 边框色 | 统一分割线颜色 |
| `$color-title` | TiFo 深品牌色 | 标题文字 |
| `$color-text` | TiFo 正文色 | 正文文字 |

**2. CSS 变量桥接（`app.scss`）**

在运行时将全部 `--nutui-*` CSS 变量指向对应的 `--tifo-*` 变量，确保 NutUI 组件在 DOM 中读取的 CSS 变量均来自 TiFo 主题：

```scss
// app.scss 中的桥接模式示例
:root, page {
  --nutui-color-primary: var(--tifo-color-primary);
  --nutui-color-primary-stop-1: var(--tifo-color-primary-stop-1);
  // ... 其余 --nutui-* 变量逐一桥接到 --tifo-* 对应项
}
```

这样即使 NutUI 组件内部使用 CSS 变量动态取色，也会通过桥接层得到 TiFo 主题色，实现编译期（Sass）与运行期（CSS 变量）双重覆盖。

#### 全局页面默认色

`app.scss` 在 `body, page, taro-page-core` 选择器上设置全局基础色，确保所有页面无需单独声明即可获得统一底色：

```scss
body, page, taro-page-core {
  background-color: var(--tifo-color-surface-warm-soft); // 暖白页面底色
  color: var(--tifo-color-brand-deep);                    // 深品牌色作为默认文字色
}
```

相关文件：

- `app/src/styles/tifo-variables.scss` — TiFo 主题变量 & NutUI 语义 token 覆盖
- `app/src/styles/nutui-variables.scss` — NutUI 完整变量参考
- `app/src/app.scss` — CSS 变量桥接 & 全局页面默认色
- `app/config/index.ts` — Sass 注入配置

---

## 十、待办（设计迭代）

- [x] ~~统一替换各页面现有蓝色 (`#4a9eff`) 和橙色 (`#ff6b35`)~~ — 已完成
- [x] ~~替换 NutUI 图标为 TiFo 自定义 SVG 图标集（运动徽章风）~~ — 已完成 (2026-03-29)
- [x] ~~统一球员编辑页为卡片分区布局（EditSection + EditHint）~~ — 已完成 (2026-03-29)
- [x] ~~统一硬编码颜色到 TiFo 主题变量（NutUI 语义覆盖 + 全局页面默认色）~~ — 已完成 (2026-03-29)
- [x] ~~排版与布局规范审计：统一文字色阶、CSS var→Sass var、字号下限~~ — 已完成 (2026-03-29)，详见 `docs/engineering/typography-layout.md`
- [ ] 设计并输出 tabBar 图标（线性风格 PNG）
- [ ] 制作 3 个状态名片模板的配色版本
