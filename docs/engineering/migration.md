# TiFo Taro Migration Notes

## 背景

原版 (`cuji_claw`) 使用微信原生小程序 + TypeScript。
本版本 (`cuji_taro`) 迁移到 **Taro 4 + React + TypeScript**，目标：

- 更好的单元测试支持（Vitest / Jest）
- React 组件模型，逻辑复用更方便
- 可扩展到 H5 / 其他平台
- 彻底绕开 Skyline 兼容问题

## 技术栈对比

| 层面 | 原版 (cuji_claw) | 新版 (cuji_taro) |
|------|-----------------|-----------------|
| 框架 | 微信原生 | Taro 4 |
| UI | React | React |
| 样式 | WXSS | SCSS |
| 渲染器 | WebView (原 Skyline) | WebView |
| 测试 | 无 | Vitest |
| UI 组件 | WeUI | NutUI / 自定义 |
| 状态管理 | app.globalData | Zustand / Context |

## 迁移顺序

1. [x] 基础配置（tabBar、路由、全局样式）
2. [x] 公共 utils（request、validator、mock）
3. [x] 公共 hooks/services（auth、dict）
4. [x] 基础组件（player-card、team-card、multi-picker）
5. [x] 页面：launch → login → home → match
6. [x] 页面：player form/detail → team form/detail
7. [x] 页面：profile → chat → admin
8. [x] 测试覆盖

## Server

Server 端（`cuji_claw/server/`）**不需要迁移**，直接复用。

## 注意事项

- Taro 里没有 `wx.` 直接用 `Taro.`
- WXML → JSX，`wx:if` → `{condition && ...}`，`wx:for` → `.map()`
- `bindtap` → `onClick`
- `<view>` → `<View>`，`<text>` → `<Text>`，`<input>` → `<Input>`
- `setData` → `useState` / `setState`
- `app.globalData` → Zustand store 或 Context
