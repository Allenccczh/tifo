---
name: nutui-lookup
description: >
  Look up NutUI React Taro component usage, props, events, and examples.
  Use this skill whenever working with NutUI components — including when writing
  or editing JSX that uses @nutui/nutui-react-taro, when the user asks how to use
  a NutUI component (Button, Dialog, Form, Picker, Input, Popup, Toast, etc.), or
  when you need to check props, events, theming, or usage patterns for any NutUI
  component. Also trigger when the user mentions "nutui", asks about Taro UI
  components, needs to pick an icon, or needs to build a form/dialog/picker/
  navbar/tabbar/popup in the mini-program.
---

# NutUI Component Lookup

This skill helps you find accurate NutUI React Taro component documentation — props, events, examples, and project-specific guidance.

## Why this matters

NutUI's API surface is large and version-sensitive. The project has curated local summaries that include project-specific notes (version caveats, recommended patterns, theme variables). These are more reliable than guessing from memory. Always consult docs before writing or modifying NutUI component code.

## Available components and icons

The project uses two NutUI packages:

- **`@nutui/nutui-react-taro`** — 96 UI components
- **`@nutui/icons-react-taro`** — 170+ icons

For the full categorized lists, read these reference files:
- `references/components.md` — all components grouped by category (Layout, Navigation, Forms, Data Display, Feedback, etc.)
- `references/icons.md` — all icons grouped by theme (Arrows, Status, Commerce, Media, etc.) plus icon props

Read the relevant reference file when you need to:
- Find which component fits a use case (e.g., "what picker should I use?")
- Check if a component exists before looking up docs
- Pick the right icon name

## Lookup procedure

### Step 1: Identify the component

If the user names a specific component, proceed to Step 2. Otherwise, read `references/components.md` to find the right component for their use case.

### Step 2: Check local docs first

Local summaries live in `docs/reference/nutui/`. These are the most reliable source because they include project-specific guidance.

```
docs/reference/nutui/AGENTS.md                              — index
docs/reference/nutui/nutui-layout-summary.md                — Layout
docs/reference/nutui/nutui-space-summary.md                  — Space
docs/reference/nutui/components/nutui-<name>-summary.md      — per-component
```

**Currently documented locally** (18 components):
Icon, Image, ConfigProvider, Tabbar, NavBar, Address, Calendar, Checkbox, DatePicker, Form, Input, Menu, InputNumber, Picker, Rate, Switch, Dialog, Steps

To look up a component:
1. Read the matching `docs/reference/nutui/components/nutui-<lowercase>-summary.md`
2. These include: import, code examples, props table, events, CSS variables, and project-specific "落地提醒" notes

### Step 3: If not covered locally, fetch from official site

For the ~78 components without local summaries, fetch the official NutUI Taro React 3.x docs.

**Base URL**: `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/`

Append the lowercase component name to the base URL:

| Component | URL |
|-----------|-----|
| Button | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/button` |
| ConfigProvider | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/ConfigProvider` |
| Cell | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/cell` |
| Popup | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/popup` |
| Toast | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/toast` |
| Tag | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/tag` |
| Badge | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/badge` |
| Avatar | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/avatar` |
| Swiper | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/swiper` |
| Overlay | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/overlay` |
| Range | `https://nutui.jd.com/taro/react/3x/#/zh-CN/component/range` |

Use WebFetch to retrieve the page. Extract the relevant props, events, and usage examples.

**Version caveat**: The project runs NutUI ~2.7.x while official docs are 3.x. Flag any API differences you notice and recommend the user verify behavior locally when uncertain.

### Step 4: For icons

Read `references/icons.md` to find the right icon name, then provide usage:

```tsx
import { IconName } from '@nutui/icons-react-taro'

<IconName size="20" color="#333" />
```

Icons with an `F` suffix are the filled/solid variant (e.g., `Heart` = outline, `HeartF` = filled).

### Step 5: Present the information

When presenting component docs, include:

1. **Import** — the exact import statement
2. **Key props** — the ones relevant to the user's use case
3. **Example code** — adapted to project patterns (Taro + React + TypeScript, `@/` path alias)
4. **Gotchas** — project-specific notes, version caveats, or WeChat mini-program constraints

## Project conventions

### Component selection
- **Always prefer NutUI / Taro built-in components** over writing custom elements. Only create custom components or SCSS when no existing NutUI or Taro component covers the need.
- Before writing any custom component, check `references/components.md` to see if NutUI already has one.

### Styling priority
1. **Component props first** — use `type`, `size`, `fill`, `background`, `style`, etc.
2. **CSS variables** — NutUI exposes `--nutui-*` variables configurable via `ConfigProvider`
3. **Custom SCSS** — only as a last resort when props and CSS variables don't suffice
- Never add custom CSS overrides for NutUI components when props can achieve the same result.

### Layout patterns
- Proportional columns → `Row` + `Col` (24-column grid)
- Equal-gap inline items → `Space` (simpler, no Col nesting)
- List-style sections with titles → `CellGroup` + `Cell`

### Imports and build
- Import components from `@nutui/nutui-react-taro`, icons from `@nutui/icons-react-taro`
- Components are auto-imported via `babel-plugin-import` — no separate CSS imports needed
- Design width is 375px; `pxtransform` handles conversion; NutUI selectors (`nut-*`) are excluded
- Path alias: `@/` maps to `src/`
