# TiFo 主题色板说明

**最后更新**: 2026-03-29

---

## 一、用途

*Updated: 2026-03-29*

这份文档整理了 TiFo 当前主题色板，覆盖：

- Sass 变量命名
- 全局 CSS 变量映射
- 推荐使用场景
- 配色搭配建议
- NutUI 语义色覆盖（见第十节）

源文件：

- `app/src/styles/tifo-variables.scss`
- `app/src/app.scss`

---

## 二、命名规则

颜色按“色系 + 强度”组织：

- `soft`: 更浅，适合背景、大面积铺色、悬浮底
- `base`: 标准主值，适合按钮、标签、强调元素
- `strong`: 更深，适合 hover、pressed、标题、深色层

示例：

```scss
$color-brand-accent-soft
$color-brand-accent
$color-brand-accent-strong
```

对应 CSS 变量：

```css
--tifo-color-brand-accent-soft
--tifo-color-brand-accent
--tifo-color-brand-accent-strong
```

---

## 三、主品牌绿色

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-primary` | `--tifo-color-primary` | `#00884b` | 主按钮、主操作、品牌主色 |
| `$color-primary-stop-1` | `--tifo-color-primary-stop-1` | `#00a85c` | 主渐变亮端 |
| `$color-primary-stop-2` | `--tifo-color-primary-stop-2` | `#006d3c` | 主渐变暗端 |
| `$color-primary-pressed` | `--tifo-color-primary-pressed` | `#005c32` | 主按钮按下态 |
| `$color-primary-light-pressed` | `--tifo-color-primary-light-pressed` | `#e0f5ea` | 浅底交互态 |
| `$color-primary-icon` | `--tifo-color-primary-icon` | `#00a85c` | 图标强调色 |

建议：

- 绿色仍然是 App 的核心识别色，不建议被蓝色系替代。
- 页面中最多保留一个主绿色强调面，避免整屏都是绿。

---

## 四、海报暖色表面系

这组颜色来自最近的插画 / loading / 海报背景方向，适合做更柔和、更有品牌感的背景层。

### 1. Cream 奶油白

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-surface-cream-soft` | `--tifo-color-surface-cream-soft` | `#fffefb` | 最浅背景、页面底色、留白区 |
| `$color-surface-cream` | `--tifo-color-surface-cream` | `#fffdf6` | 卡片底、加载面板底 |
| `$color-surface-cream-strong` | `--tifo-color-surface-cream-strong` | `#f5efdf` | 分层底色、轻微压暗区 |

### 2. Warm 暖米色

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-surface-warm-soft` | `--tifo-color-surface-warm-soft` | `#fbf7ec` | 暖底过渡、空态背景 |
| `$color-surface-warm` | `--tifo-color-surface-warm` | `#f7f1df` | 大面积暖色背景 |
| `$color-surface-warm-strong` | `--tifo-color-surface-warm-strong` | `#ebe1c0` | 分块背景、强调容器 |

### 3. Gold 浅金色

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-surface-gold-soft` | `--tifo-color-surface-gold-soft` | `#f8efdb` | 渐变高光、轻装饰底 |
| `$color-surface-gold` | `--tifo-color-surface-gold` | `#f3e7c9` | 品牌背景、海报面板 |
| `$color-surface-gold-strong` | `--tifo-color-surface-gold-strong` | `#e3d29c` | 轻徽章底、视觉点缀 |

建议：

- 这三组更适合做底，不适合直接拿来做正文文字。
- 想做“高级感”时，优先用奶油白 + 暖米色 + 深绿，而不是高饱和撞色。

---

## 五、品牌强调色

### 1. Deep 深绿黑

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-brand-deep-soft` | `--tifo-color-brand-deep-soft` | `#2a5447` | 次级深色文字、深色图形 |
| `$color-brand-deep` | `--tifo-color-brand-deep` | `#14352a` | 标题、深色按钮、重点文本 |
| `$color-brand-deep-strong` | `--tifo-color-brand-deep-strong` | `#0b2119` | 最深层、深色背景、压暗态 |

### 2. Accent 暖橙

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-brand-accent-soft` | `--tifo-color-brand-accent-soft` | `#e69155` | 高光、轻标签、提示底 |
| `$color-brand-accent` | `--tifo-color-brand-accent` | `#d96a1d` | 品牌点缀、插画焦点、强调按钮 |
| `$color-brand-accent-strong` | `--tifo-color-brand-accent-strong` | `#b8530f` | 悬停、按下态、深色强调 |

### 3. Field 草地绿

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-brand-field-soft` | `--tifo-color-brand-field-soft` | `#2b9665` | 轻标签、辅助装饰 |
| `$color-brand-field` | `--tifo-color-brand-field` | `#0b7a48` | 品牌辅助绿、图形背景 |
| `$color-brand-field-strong` | `--tifo-color-brand-field-strong` | `#075b35` | 深色绿强调、hover |

建议：

- 深绿适合文字和结构，暖橙适合点缀，不要反过来大面积使用。
- 暖橙在同一屏里最好只出现 1 到 2 个焦点位置。

---

## 六、天空蓝系

蓝色不是主品牌色，而是补充情绪色，适合“天空、清爽、开放、信息层”的表达。

### 1. Sky 基础天空蓝

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-sky-soft` | `--tifo-color-sky-soft` | `#eaf4ff` | 浅背景、信息面板底 |
| `$color-sky` | `--tifo-color-sky` | `#7db7f0` | 天空感装饰、信息按钮 |
| `$color-sky-strong` | `--tifo-color-sky-strong` | `#4a8fd8` | 链接态、信息强调 |

### 2. Mist 灰蓝

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-sky-mist-soft` | `--tifo-color-sky-mist-soft` | `#f1f6fb` | 极浅面板、分区背景 |
| `$color-sky-mist` | `--tifo-color-sky-mist` | `#b4c7d9` | 中性信息块、弱强调卡片 |
| `$color-sky-mist-strong` | `--tifo-color-sky-mist-strong` | `#7f97ad` | 描边、辅助文字、边框 |

### 3. Clear 晴空蓝

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-sky-clear-soft` | `--tifo-color-sky-clear-soft` | `#eef7ff` | 清爽背景、空态背景 |
| `$color-sky-clear` | `--tifo-color-sky-clear` | `#8fc7ff` | 高亮信息块、轻品牌插图 |
| `$color-sky-clear-strong` | `--tifo-color-sky-clear-strong` | `#5aa8f2` | 信息型 CTA、可点击强调 |

### 4. Night 夜空蓝

| Sass Token | CSS Variable | 色值 | 推荐用途 |
|---|---|---|---|
| `$color-sky-night-soft` | `--tifo-color-sky-night-soft` | `#35597a` | 深色卡片背景 |
| `$color-sky-night` | `--tifo-color-sky-night` | `#223a52` | 深色模块、夜间感头图 |
| `$color-sky-night-strong` | `--tifo-color-sky-night-strong` | `#142638` | 最深蓝底、覆盖层 |

建议：

- 蓝色用于“补充气质”，不是替代主绿。
- 晴空蓝更适合年轻感、H5 感；灰蓝更适合中性信息区；夜空蓝适合深色专题头图。

---

## 七、推荐搭配

### 1. 品牌主界面

- 主色：`$color-primary`
- 背景：`$color-surface-cream` / `$color-surface-warm-soft`
- 标题：`$color-brand-deep`
- 点缀：`$color-brand-accent`

### 2. 海报 / Loading / 引导页

- 背景：`$color-surface-cream` + `$color-surface-gold`
- 结构色：`$color-brand-deep`
- 主图形：`$color-brand-field`
- 高光：`$color-brand-accent-soft`

### 3. 信息面板 / 天空氛围

- 背景：`$color-sky-soft` / `$color-sky-clear-soft`
- 信息强调：`$color-sky-strong` / `$color-sky-clear-strong`
- 文字：`$color-brand-deep`

### 4. 深色专题头图

- 背景：`$color-sky-night`
- 深层：`$color-sky-night-strong`
- 文本：`$color-surface-cream`
- 点缀：`$color-brand-accent-soft`

---

## 八、使用示例

### Sass

```scss
.hero-panel {
  background: linear-gradient(135deg, $color-surface-cream 0%, $color-surface-gold 100%);
  color: $color-brand-deep;
}

.info-banner {
  background: $color-sky-soft;
  border: 1px solid $color-sky-mist;
  color: $color-sky-night;
}
```

### CSS Variables

```css
.cta {
  background: var(--tifo-color-primary);
  color: var(--tifo-color-surface-cream);
}

.empty-state {
  background: var(--tifo-color-sky-clear-soft);
  color: var(--tifo-color-brand-deep);
}
```

---

## 九、使用边界

- 不要同时在一个模块里混用过多色系，优先保持 1 个主色 + 1 个辅助色。
- 暖橙和晴空蓝都属于视觉抢眼色，同屏共用时要控制面积。
- 深色背景上优先使用奶油白或浅金色文字，不要直接上纯黑。
- 蓝色系目前是补充色板，不建议拿来替换全局主操作色。

---

## 十、语义色映射（NutUI 覆盖）

`tifo-variables.scss` 中定义了一组语义色别名，用于覆盖 NutUI 默认的语义 token（原始值使用标准红/蓝/灰）。这些别名将 NutUI 的语义概念映射到 TiFo 调色板色值：

| 语义角色 | NutUI 默认 | TiFo 映射 |
|---|---|---|
| Default | 灰色系 | Surface Cream 系 |
| Info | 蓝色 | Sky Clear 系 |
| Success | 绿色 | Brand Field 系 |
| Warning | 橙色 | Surface Gold Strong + Brand Accent |
| Danger | 红色 | Brand Accent 系（暖橙） |

### 背景与边框 token

- `$color-background` → `$color-surface-warm-soft`（页面通用底色）
- overlay → cream（浮层底）
- sunken → warm（下沉区背景）
- `$color-border` → `rgba($color-brand-deep, 0.08)`（统一边框透明深绿）

### 文字 token

| Token | 映射 | 说明 |
|---|---|---|
| `$color-title` | `$color-brand-deep` | 标题级文本 |
| `$color-text` | `$color-brand-deep` 76% opacity | 正文文本 |
| `$color-text-help` | `$color-brand-deep` 56% opacity | 辅助说明文字 |

### 桥接机制

上述 Sass 变量通过 `app.scss` 中的 `--nutui-*` CSS 自定义属性声明桥接到全局，所有 NutUI 组件会自动以 TiFo 调色板渲染，无需对单个组件做额外覆盖。

```scss
// app.scss 示例
:root {
  --nutui-color-primary: #{$color-primary};
  --nutui-color-info: #{$color-sky-clear};
  --nutui-color-success: #{$color-brand-field};
  --nutui-color-warning: #{$color-brand-accent};
  --nutui-color-danger: #{$color-brand-accent};
  --nutui-color-background: #{$color-surface-warm-soft};
  --nutui-color-title: #{$color-brand-deep};
  // ...
}
```

建议：

- 如需调整全局 NutUI 色调，修改 `tifo-variables.scss` 中的语义别名变量，而不是直接覆盖单个组件的 CSS 变量。
- Danger 使用暖橙而非红色，符合 TiFo 品牌调性，但需注意在高危操作场景（删除、警告）中是否仍有足够的视觉区分度。