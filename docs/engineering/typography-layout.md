# 排版与布局规范 — Typography & Layout Guideline

**版本**: V1.0
**最后更新**: 2026年3月
**关联文件**:
- `app/src/styles/tifo-variables.scss` — 主题色变量
- `app/src/styles/nutui-variables.scss` — NutUI 基础变量参考
- `app/src/app.scss` — 全局样式 & CSS 变量桥接
- `docs/engineering/design-system.md` — 设计规范总纲
- `docs/engineering/theme-palette.md` — 色板详解

---

## 一、设计基准

| 项目 | 值 | 说明 |
|---|---|---|
| 设计稿宽度 | **375px** | `config/index.ts` → `designWidth: 375` |
| 单位 | **px**（源码） | `pxtransform` 自动转换为 rpx/rem |
| 基础网格 | **4px** | 所有间距、尺寸优先取 4 的倍数 |
| NutUI 排除 | `nut-*` 选择器 | NutUI 组件不被 pxtransform 转换 |

> 在 375px 设计稿下，1px 源码 = 2rpx 运行时（deviceRatio 750:1, 375:2）。
> SCSS 中直接写 px，构建工具自动换算，**禁止手写 rpx**。

---

## 二、字体栈 (Font Stack)

```scss
// 系统默认 — 与 NutUI $font-family 一致
font-family: PingFang SC, Microsoft YaHei, Helvetica, Hiragino Sans GB, SimSun, sans-serif;
```

| 场景 | 字体优先级 | 说明 |
|---|---|---|
| 中文正文 | PingFang SC (iOS) / Noto Sans CJK (Android) | 系统渲染最佳 |
| 英文 & 数字 | Helvetica → system sans-serif | 半等宽数字体现运动感 |
| 等宽数据 | `font-variant-numeric: tabular-nums` | 比分、统计数字对齐 |

**规则**：不引入外部字体文件，减小包体积（小程序 2MB 限制）。

---

## 三、字阶系统 (Type Scale)

设计稿 375px 基准，源码直接写 px。

### 3.1 语义字阶

| 级别 | 字号 | 字重 | 行高 | 色值 | 用途 |
|---|---|---|---|---|---|
| **Display** | 36px | 800 | 1.1 | `$color-surface-cream` | 深色背景大标题（Hero 区） |
| **H1** | 22px | 700 | 1.28 | `$color-brand-deep` | 页面主标题、Hero 标题 |
| **H2** | 18px | 600 | 1.35 | `$color-brand-deep` | 区块标题、Profile 姓名 |
| **H3** | 15–16px | 600 | 1.4 | `$color-brand-deep` | 卡片标题、Section Header |
| **Body** | 14px | 400 | 1.5 | `$color-text` | 正文、列表项、表单项 |
| **Body Small** | 13px | 400 | 1.45 | `$color-text` | 紧凑正文、Tab 文字 |
| **Caption** | 12px | 400 | 1.55 | `$color-text-help` | 辅助说明、描述行 |
| **Micro** | 11px | 400 | 1.4 | `$color-text-help` | 时间戳、角标、Badge Label |

### 3.2 NutUI 字号映射

| TiFo 语义 | NutUI Token | 默认值 |
|---|---|---|
| Micro | `$font-size-xs` | 11px |
| Caption | `$font-size-s` | 12px |
| Body | `$font-size-base` | 14px |
| Body Small | — | 13px（手写） |
| H3 | `$font-size-l` ~ `$font-size-icon` | 15–16px |
| H2 | `$font-size-xl` | 18px |
| H1 | — | 22px（手写） |
| Display | — | 36px（手写） |

### 3.3 字重映射

| TiFo 语义 | NutUI Token | 值 |
|---|---|---|
| Regular | `$font-weight` | 400 |
| Medium | `$font-weight-medium` | 500 |
| Semibold | `$font-weight-bold` | 600 |
| Bold | — | 700 |
| Black | — | 800 |

> **原则**：正文用 400，小标题用 600，页面主标题用 700，仅 Hero/数据高亮用 800。

---

## 四、文字色彩 (Text Colors)

从 `tifo-variables.scss` 语义色映射：

| 场景 | Sass 变量 | 色值 | CSS 变量 |
|---|---|---|---|
| 标题 | `$color-title` / `$color-brand-deep` | `#14352a` | `--tifo-color-brand-deep` |
| 正文 | `$color-text` | `rgba(#14352a, 0.76)` | `--nutui-color-text` |
| 辅助 | `$color-text-help` | `rgba(#14352a, 0.56)` | `--nutui-color-text-help` |
| 禁用 | `$color-text-disabled` | `$color-sky-mist-strong` | `--nutui-color-text-disabled` |
| 深底反白 | `$color-text-dark` | `rgba(#fffefb, 0.92)` | `--nutui-color-text-dark` |
| 链接 | `$color-text-link` | `$color-sky-night` | `--nutui-color-text-link` |
| 品牌强调 | `$color-primary` | `#0b7a48` | `--tifo-color-primary` |
| 暖橙强调 | `$color-brand-accent` | `#d96a1d` | `--tifo-color-brand-accent` |

**规则**：
- 深底（渐变 Header、Hero 区）文字**一律用** `$color-surface-cream` 或 `$color-text-dark`
- 浅底文字**禁止**使用纯 `#000` 或 `#333`，统一走 `$color-brand-deep` 色系
- 辅助文字的透明度层级：76%（正文）→ 56%（辅助）→ 禁用色

---

## 五、间距系统 (Spacing)

### 5.1 基础 4px 网格

所有间距、内边距、margin 取 **4 的倍数**：

| Token | 值 | 用途 |
|---|---|---|
| `space-1` | 4px | 图标与文字间隙、最小元素间距 |
| `space-2` | 8px | 行内元素间距、紧凑内边距 |
| `space-3` | 12px | 卡片间距、列表项 gap、页面侧边距 |
| `space-4` | 16px | 卡片内边距、Section 内间距 |
| `space-5` | 20px | Header 内边距、较宽裕的内容区域 |
| `space-6` | 24px | 大区块 header 上方间距 |
| `space-8` | 32px | 页面级区块间距 |
| `space-10` | 40px | Header 顶部内边距（含状态栏补偿） |

### 5.2 页面级间距规范

| 位置 | 值 | 说明 |
|---|---|---|
| 页面水平内边距 | **12px** | `.page-container` 左右 padding |
| 卡片间竖向间距 | **12px** | 卡片之间 `margin-bottom` 或父容器 `gap` |
| 底部安全区 | **120px** | `padding-bottom`，为 TabBar 留空 |
| Section 内部 padding | **16px** | 卡片/区块内容区 |
| 渐变 Header padding | **20px 水平 / 40px 顶部** | Profile header 等 |

### 5.3 NutUI 间距 Token

| NutUI Token | 默认值 | 常用场景 |
|---|---|---|
| `$spacing-xxs` | 4px | 极小间距 |
| `$spacing-base` | 8px | 基础间距 |
| `$spacing-xl` | 12px | 常用间距 |
| `$spacing-xxl` | 16px | 卡片内边距 |
| `$spacing-xxxl` | 18px | 较大间距 |

---

## 六、布局模式 (Layout Patterns)

### 6.1 页面骨架

所有页面遵循统一骨架结构：

```
┌─────────────────────────┐
│  状态栏 (系统)           │
├─────────────────────────┤
│  导航栏 / Header         │ ← 渐变背景或透明
├─────────────────────────┤
│                         │
│  内容区 (可滚动)         │ ← padding: 0 12px 120px
│    ├── Hero / Banner    │ ← 可选
│    ├── Filter / Tabs    │ ← 可选
│    ├── Card 1           │
│    ├── Card 2           │
│    └── ...              │
│                         │
├─────────────────────────┤
│  TabBar (固定底部)       │ ← box-shadow 上方阴影
└─────────────────────────┘
```

**页面容器标准写法**：

```scss
.page-container {
  min-height: 100vh;
  background: $color-background;       // 暖白底 #fbf7ec
  padding: 0 12px 120px;              // 侧边距 + 底部 TabBar 留空
  display: flex;
  flex-direction: column;
  gap: 12px;                           // 子元素统一间距
}
```

### 6.2 渐变 Header

用于 Profile、详情页顶部的品牌渐变区域：

```scss
.xxx-header {
  position: relative;
  border-radius: 0 0 16px 16px;       // 底部圆角
  padding: 40px 20px 20px;            // 顶部留足状态栏空间
  margin: -12px -12px 0;              // 突破父容器 padding，满宽
  color: $color-surface-cream;        // 反白文字

  // 球员绿
  background: linear-gradient(135deg, $color-primary-stop-1, $color-primary);
  // 球队蓝
  &--team { background: linear-gradient(135deg, $color-domain-team-soft, $color-domain-team); }
  // 赛事橙
  &--match { background: linear-gradient(135deg, $color-domain-match-soft, $color-domain-match); }
}
```

### 6.3 卡片 (Card)

```scss
.card {
  background: $color-surface-cream;   // 奶油白卡片底
  border-radius: 12px;
  padding: 16px;
  // 无 box-shadow（保持轻量），靠底色差异区分层次
}
```

**卡片层次**：

| 层级 | 背景色 | 用途 |
|---|---|---|
| 页面底 | `$color-background` (#fbf7ec) | 最底层 |
| 一级卡片 | `$color-surface-cream` (#fffdf6) | 标准内容卡片 |
| 二级嵌套 | `$color-surface-warm-soft` (#fbf7ec) | 卡片内嵌区域 |
| 高亮区 | `$color-surface-gold-soft` (#f8efdb) | 特殊强调区域 |

### 6.4 Hero 区 (首页 Banner)

```scss
.hero {
  min-height: 140px;
  padding: 12px 12px 18px;
  border-radius: 28px;                // 大圆角，Magazine 风格
  overflow: hidden;
  color: $color-surface-gold-soft;
  // 装饰性伪元素（圆形 + 矩形光斑）增加层次感
}
```

### 6.5 列表布局

```scss
// 纵向列表 — 卡片流
.list-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

// 横向标签 / Badge 布局
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

// 信息行 — 图标 + 文字
.info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: $color-text-help;
}
```

### 6.6 编辑页卡片分区 (EditSection)

所有表单编辑页使用 `EditSection` 组件包裹，提供一致的分区视觉：

```
┌── EditSection ──────────────────┐
│ 🏈 位置信息          (可选副标题) │ ← icon + title header
├─────────────────────────────────┤
│ [NutUI Form items]              │ ← 内容区
└─────────────────────────────────┘
 💡 选择你擅长的位置               ← EditHint（可选）
```

---

## 七、圆角系统 (Border Radius)

| Token | 值 | 用途 |
|---|---|---|
| `radius-xs` | 4px | 小标签、内嵌 chip |
| `radius-s` | 8px | Hint 栏、输入框、紧凑卡片 |
| `radius-m` | 12px | 标准卡片、CellGroup |
| `radius-l` | 16px | Header 底部圆角、大卡片 |
| `radius-xl` | 20px | Tab 切换器背景、圆角按钮 |
| `radius-xxl` | 28px | Hero Banner、特色大卡片 |
| `radius-full` | 999px / 50% | 圆形头像、Pill 形按钮/Badge |

---

## 八、阴影系统 (Shadow)

项目整体偏**扁平化**，阴影克制使用：

| 场景 | 值 | 说明 |
|---|---|---|
| 无阴影 | — | 大多数卡片靠背景色差异分层 |
| TabBar | `0 -2px 8px rgba(0,0,0,0.08)` | 底部 Tab 栏上方轻阴影 |
| Hero 卡片 | `0 16px 32px rgba(color, 0.18~0.22)` | 彩色阴影，颜色跟随卡片主色 |
| 浮层 / 弹窗 | NutUI Popup 默认 | 使用 NutUI 组件自带阴影 |

---

## 九、响应式与自适应

| 规则 | 说明 |
|---|---|
| pxtransform | 源码 px → 运行时 rpx (WeApp) / rem (H5)，自动适配 |
| NutUI 豁免 | `nut-*` 选择器不转换，NutUI 组件自身已做适配 |
| 弹性布局优先 | 使用 `flex` + `gap`，而非固定宽度计算 |
| 百分比宽度 | 仅用于 `flex: 1` 或 NutUI `Row + Col`，不手写 `width: 50%` |
| 安全区 | 底部用 `env(safe-area-inset-bottom)` 或 padding 补偿 |

---

## 十、组件选型速查

| 需求 | 首选方案 | 备注 |
|---|---|---|
| 等比列布局 | NutUI `Row` + `Col` (24栏) | 球员信息多列展示 |
| 等距行内元素 | NutUI `Space` | 按钮组、标签组 |
| 标题 + 内容分区 | NutUI `CellGroup` + `Cell` | 设置页、信息列表 |
| 表单 | NutUI `Form` + `Form.Item` | 编辑页嵌套在 EditSection 内 |
| 弹窗 | NutUI `Popup` / `Dialog` | — |
| 下拉刷新 | NutUI `PullToRefresh` | 首页列表 |
| 虚拟长列表 | NutUI `VirtualList` | 首页球员/球队列表 |
| 顶部切换 | 自定义 `.home-tabs` | 简单 flex 切换器 |

---

## 十一、SCSS 编写规范

### 11.1 变量引用优先级

1. **TiFo 语义变量**（`$color-primary`, `$color-text`, `$color-background`...）— 首选
2. **NutUI Token**（`$font-size-base`, `$spacing-xxl`...）— 字号、间距可用
3. **CSS 变量**（`var(--tifo-color-*)`) — 仅在需要运行时动态切换时使用
4. **硬编码值** — 仅在极个别一次性场景，且必须注释说明

### 11.2 禁止事项

```scss
// ❌ 禁止：硬编码颜色
color: #333;
background: #f5f5f5;

// ✅ 正确：使用语义变量
color: $color-text;
background: $color-background;

// ❌ 禁止：手写 rpx
font-size: 28rpx;
padding: 24rpx;

// ✅ 正确：写 px，让 pxtransform 转换
font-size: 14px;
padding: 12px;

// ❌ 禁止：在多个文件重复相同样式块
// ✅ 正确：提取 mixin 或共享 scss 文件
```

### 11.3 BEM 命名

```scss
.profile-header {           // Block
  &__name { ... }           // Element
  &__name-row { ... }       // Sub-element (用连字符)
  &--team { ... }           // Modifier
}
```

---

## 十二、排版组合速查 (Cheat Sheet)

### 页面标题

```scss
font-size: 22px;
font-weight: 700;
line-height: 1.28;
color: $color-brand-deep;
```

### 区块标题

```scss
font-size: 16px;
font-weight: 600;
line-height: 1.4;
color: $color-brand-deep;
```

### 正文

```scss
font-size: 14px;
font-weight: 400;
line-height: 1.5;
color: $color-text;
```

### 辅助说明

```scss
font-size: 12px;
font-weight: 400;
line-height: 1.55;
color: $color-text-help;
```

### 深底反白标题

```scss
font-size: 18px;
font-weight: bold;
line-height: 1.4;
color: $color-surface-cream;
```

### 深底反白描述

```scss
font-size: 12px;
line-height: 1.55;
color: rgba($color-surface-cream, 0.78);
```

### 数据高亮

```scss
font-size: 20px;
font-weight: 700;
line-height: 1;
font-variant-numeric: tabular-nums;
```

---

## 十三、可访问性要点

| 规则 | 要求 |
|---|---|
| 对比度 | 正文文字与背景 ≥ 4.5:1 (WCAG AA) |
| 最小可点击 | 按钮/可交互元素最小 44×44px 触摸面积 |
| 文字缩放 | 不使用固定容器高度限制文字溢出 |
| 颜色独立 | 状态信息不单靠颜色区分，配合图标/文字 |
