# Testing Workflow Improvement

## Introduction / Overview

TiFo 当前的开发测试流程依赖微信开发者工具：Taro 构建 weapp → 微信开发者工具打开 → 手动操作验证。这一流程存在三个痛点：

1. **启动慢**：每次代码变更需等待 weapp 编译 + 微信开发者工具刷新
2. **无法自动化**：微信开发者工具无法被 AI 或 CI 驱动
3. **调试不便**：缺少浏览器 DevTools 的完整调试能力（网络面板、元素审查等）

本方案通过启用 H5 模式 + 开发专用登录 + MCP Playwright AI 驱动测试 + API/单元测试增强，建立一套人机皆宜的测试体系。

## Goals

1. **H5 浏览器预览**：开发者可在浏览器中直接查看和调试应用，无需微信开发者工具
2. **AI E2E 测试**：GitHub Copilot 通过 MCP Playwright 自动操控浏览器，验证页面交互
3. **API 接口测试**：通过 supertest 自动验证后端 API 的输入输出和错误处理
4. **单元测试增强**：扩展 Vitest/Jest 覆盖率，支持组件级别测试

## User Stories

1. **作为开发者**，我希望运行 `pnpm run dev:h5` 后在浏览器中立即看到应用效果，这样我可以快速验证 UI 变更而不需要等待微信开发者工具启动。

2. **作为开发者**，我希望在 H5 模式下可以通过手机号登录，这样我可以测试需要认证的页面和功能。

3. **作为 AI 助手 (GitHub Copilot)**，我希望通过 MCP Playwright 工具打开浏览器、点击元素、填表单、截图，这样我可以自动验证页面功能是否正常。

4. **作为开发者**，我希望运行 `pnpm run test:e2e` 来自动验证后端 API 是否正确，这样我可以在修改后端代码后快速确认接口没有破损。

5. **作为开发者**，我希望组件测试可以在 jsdom 环境中运行，这样我可以测试 React 组件的渲染和交互逻辑。

## Functional Requirements

### FR-1: H5 开发服务器代理配置

- FR-1.1: H5 devServer 在 `localhost:10086` 启动
- FR-1.2: 请求路径 `/api/v1/*` 代理到 `http://localhost:3000/api/v1/*`
- FR-1.3: 请求路径 `/uploads/*` 代理到 `http://localhost:3000/uploads/*`
- FR-1.4: H5 构建时 `TARO_APP_API` 自动覆写为 `/api/v1`（相对路径），weapp 构建不受影响

### FR-2: 开发专用登录接口

- FR-2.1: Server 新增 `POST /api/v1/auth/login/dev` 端点，接收 `{ phone: string }`
- FR-2.2: 该端点仅在 `NODE_ENV !== 'production'` 时可用，生产环境返回 403
- FR-2.3: 根据手机号查找用户；若不存在则创建（openid 为 `dev_{phone}`，userType 为 0）
- FR-2.4: 返回与微信登录一致的响应结构：`{ token, userId, userType, nickname, avatarUrl, phone }`
- FR-2.5: App 侧新增 `authService.loginByPhone(phone)` 函数

### FR-3: H5 登录页面适配

- FR-3.1: 在 `profile.tsx` 的未登录状态下，检测 `process.env.TARO_ENV === 'h5'`
- FR-3.2: H5 环境显示手机号输入框 + 登录按钮（使用 NutUI Input + Button 组件）
- FR-3.3: WeChat 环境保留原有的 `openType="getPhoneNumber"` 按钮
- FR-3.4: 登录成功后与微信登录走相同的后续流程（setAuth → role popup if userType === 0）

### FR-4: MCP Playwright AI 测试工作流

- FR-4.1: 编写 E2E 测试运行手册（`docs/engineering/e2e-testing-runbook.md`）
- FR-4.2: 手册包含至少 5 个测试场景，每个场景有明确的步骤和预期结果
- FR-4.3: 手册说明前置条件（server 启动、H5 启动、数据库已 seed）

### FR-5: API E2E 测试

- FR-5.1: 创建 `server/test/jest-e2e.json` 配置文件（已有 `test:e2e` script 引用）
- FR-5.2: 创建测试工具函数（bootstrap app、获取 test token）
- FR-5.3: 覆盖 auth、dict、player、match 模块的关键端点
- FR-5.4: 测试通过 `pnpm run test:e2e` 命令运行

### FR-6: 单元测试增强

- FR-6.1: App Vitest 切换到 jsdom 环境，支持 `.spec.tsx` 组件测试文件
- FR-6.2: 创建全局 test-setup 文件，mock `@tarojs/taro` 和 `@tarojs/components`
- FR-6.3: 新增 request 工具函数、auth service、home-filtering 逻辑、app-tabbar 组件的测试
- FR-6.4: Server 新增 auth service 和 auth controller 的单元测试

## Non-Goals (Out of Scope)

1. **不替代微信开发者工具**：H5 模式用于快速开发预览和自动化测试，最终发布前仍需在微信开发者工具中验证
2. **不搭建 CI/CD 流水线**：本方案聚焦本地测试基础设施，CI/CD 集成为后续工作
3. **不添加密码认证**：开发登录仅用手机号直连，不引入密码体系
4. **不安装 Playwright 项目依赖**：AI 测试通过 MCP 插件驱动，不在项目中安装 Playwright 包
5. **不做可视化回归测试**：不引入截图对比工具（如 Percy），截图仅用于人工确认

## Design Considerations

### H5 登录表单组件

新建 `app/src/components/h5-login-form/H5LoginForm.tsx`，使用 NutUI 的 `Input` 和 `Button` 组件：
- `Input`: `type="tel"`, placeholder="请输入手机号"
- `Button`: `type="primary"`, 全宽, loading 状态
- 回调: `onLoginSuccess(response: LoginResponse)`

### 平台检测方式

使用 `process.env.TARO_ENV === 'h5'`（编译期常量）。Taro 构建时会将此替换为字面量 `true` 或 `false`，webpack 的 dead code elimination 会移除不相关平台的代码分支。

## Technical Considerations

### H5 与 WeChat 的差异

| 能力 | WeChat | H5 | 影响 |
|------|--------|----|------|
| `Taro.login()` | 返回 code | 返回空 | 需替代登录方式 |
| `openType="getPhoneNumber"` | 弹出授权 | 不可用 | 需替代 UI |
| `Taro.request()` | wx.request | fetch | 透明兼容 |
| `Taro.setStorageSync` | wx storage | localStorage | 透明兼容 |
| NutUI 组件 | 正常 | 正常 | 无影响 |
| Tencent IM SDK | 正常 | 正常 | 无影响 |

### 安全保障

开发登录端点的安全策略：
- **环境守卫**：`process.env.NODE_ENV === 'production'` 时返回 403 Forbidden
- **合成 OpenID**：使用 `dev_` 前缀避免与真实微信 openid 冲突
- **不暴露敏感信息**：响应结构与微信登录一致，不额外暴露内部数据

### API E2E 测试数据库

E2E 测试使用开发数据库（与 `start:dev` 共享），依赖 seed 数据。测试创建的数据使用 `dev_` 前缀 openid，可在 `afterAll` 中清理。

## Success Metrics

1. **H5 预览可用**：`pnpm run dev:h5` 启动后，浏览器可正常浏览所有公开页面
2. **开发登录可用**：H5 模式下可通过手机号登录，访问认证页面
3. **AI 可自动测试**：GitHub Copilot 使用 MCP Playwright 可完成至少 5 个测试场景
4. **API 测试通过**：`pnpm run test:e2e` 全部通过
5. **单元测试通过**：`pnpm test`（app + server）全部通过，覆盖率提升

## Open Questions

1. **H5 devServer 端口**：默认使用 Taro 的 10086，如与其他服务冲突需调整
2. **测试数据库隔离**：当前方案使用共享开发数据库；未来是否需要独立测试数据库？
3. **Chat 功能 E2E**：Tencent IM SDK 在 H5 中可用，但需要有效的 userSig，是否纳入测试范围？
