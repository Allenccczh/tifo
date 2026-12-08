# 登录时收集微信昵称和头像

> **Feature**: wechat-profile-collect
> **Created**: 2026-03-15
> **Last Updated**: 2026-03-15

---

## 1. Introduction / Overview

当前登录流程仅收集微信手机号（通过 `getPhoneNumber` 按钮），用户的昵称和头像在登录后为空，需要手动去"我的"页面修改。本功能在登录成功后增加一步"完善资料"页面，让用户在登录流程中填写昵称和选择头像，并保存到后端 User 表。昵称和头像均为**选填**，用户可跳过。

> **微信平台限制说明**: 自 2022 年开始，`wx.getUserProfile` 和 `wx.getUserInfo` 不再返回真实昵称和头像（仅返回"微信用户" + 灰色默认头像）。因此需要使用微信官方推荐的 `<Input type="nickname">` 组件让用户主动输入，以及 `<button open-type="chooseAvatar">` 让用户选择微信头像。

## 2. Goals

1. 登录后引导用户填写昵称和选择头像，降低"我的"页面空头像空昵称的比率
2. 头像上传到服务器 `uploads/` 目录，持久化存储，不使用微信临时链接
3. 昵称和头像均为选填，用户可跳过直接进入下一步
4. 复用已有的文件上传基础设施（`POST /files/upload` + `FileRecord`）
5. 复用已有的 `PUT /auth/profile` 接口（扩展支持 `avatarUrl` 字段）

## 3. User Stories

| # | As a... | I want to... | So that... |
|---|---------|-------------|-----------|
| 1 | 新注册用户 | 在登录时可以填写昵称和选择头像 | 我的资料从一开始就有个性化信息 |
| 2 | 新注册用户 | 可以跳过昵称和头像填写 | 不被强制要求提供个人信息 |
| 3 | 老用户 | 登录时直接进入首页，不再看到资料完善页 | 登录流程不累赘 |
| 4 | 任何用户 | 在"我的"页面修改昵称和头像 | 可以随时更新个人信息 |

## 4. Functional Requirements

### 4.1 登录流程变更

1. 当 `loginByWechat` 返回成功，用户为**新用户**（`userType === 0` 且 `nickname` 为空）时，跳转到新的"完善资料"页面 `/pages/login/profile-setup/profile-setup`
2. **老用户**（已有 `nickname` 或 `userType > 0`）则沿用现有流程，直接路由到对应页面
3. "完善资料"页面需要接收 `pendingUserType` 参数（通过 URL query 或从 auth store 读取），在提交或跳过后执行 `setUserType` 再路由

### 4.2 完善资料页面

页面结构（从上到下）：

```
┌──────────────────────────────┐
│        完善个人资料            │  ← 页面标题
│                              │
│       ┌──────────┐           │
│       │  头像区域  │           │  ← 点击弹出 chooseAvatar
│       │  (圆形)   │           │
│       └──────────┘           │
│       点击选择头像             │  ← 提示文字
│                              │
│  ┌────────────────────────┐  │
│  │ 昵称: [请输入昵称      ] │  │  ← 微信 nickname Input
│  └────────────────────────┘  │
│                              │
│  ┌────────────────────────┐  │
│  │       保存并继续         │  │  ← 主按钮
│  └────────────────────────┘  │
│                              │
│         跳过                  │  ← 文字链接
└──────────────────────────────┘
```

1. **头像选择区域**：
   - 使用微信 `<button open-type="chooseAvatar">` 让用户选择微信头像
   - Taro 中对应 `<Button openType="chooseAvatar" onChooseAvatar={handleChooseAvatar}>`
   - 选择后得到临时文件路径，调用 `uploadFile(tempPath, 'avatar')` 上传到服务器
   - 上传成功后显示头像预览（圆形裁剪）
   - 未选择时显示灰色占位头像

2. **昵称输入**：
   - 使用微信 `<Input type="nickname">` 组件获取微信昵称自动填充
   - Taro 中对应 `<Input type="nickname" placeholder="请输入昵称" />`
   - 最大长度 50 字符（与数据库 `VARCHAR(50)` 一致）

3. **保存并继续**按钮：
   - 调用 `PUT /auth/profile` 提交 `{ nickname, avatarUrl }`
   - 更新 auth store 中的 `nickname` 和 `avatarUrl`
   - 如果有 `pendingUserType`，调用 `setUserType`
   - 然后路由到对应页面（球员表单/球队表单/首页）

4. **跳过**链接：
   - 不提交任何资料
   - 直接执行 `setUserType`（如果需要）并路由

### 4.3 后端接口变更

1. **扩展 `PUT /auth/profile`**（`UpdateProfileDto`）：新增 `avatarUrl` 字段
   - 当前 DTO 仅支持 `nickname`
   - 新增 `@IsOptional() @IsString() @MaxLength(500) avatarUrl?: string`
   - Service 层在 `updateProfile()` 中同时更新 `nickname` 和 `avatarUrl`

2. **无需新建接口**：复用现有的 `POST /files/upload` 上传头像，复用 `PUT /auth/profile` 提交昵称和头像 URL

### 4.4 "我的"页面头像修改

1. 在 profile 页面头部的头像区域添加点击事件
2. 点击弹出 `chooseAvatar` 选择微信头像
3. 上传后调用 `PUT /auth/profile` 更新 `avatarUrl`
4. 同步更新 auth store

### 4.5 登录判断逻辑

```
loginByWechat 返回
  ├── userType > 0（老用户）→ 直接路由到对应页面（现有逻辑）
  ├── userType === 0 且 nickname 有值（已填资料的未选类型用户）→ 执行 setUserType → 路由
  └── userType === 0 且 nickname 为空（新用户）→ 跳转到 /pages/login/profile-setup/profile-setup
```

## 5. Non-Goals (Out of Scope)

1. **不收集性别和地区** — 仅收集昵称和头像
2. **不使用 `getUserProfile` / `getUserInfo`** — 这些 API 已被微信废弃
3. **不做头像裁剪** — `chooseAvatar` 返回的已是微信处理过的方形头像
4. **不修改注册成功后的球员/球队表单** — 表单保持不变
5. **老用户不强制补充** — 已注册用户登录时不弹出资料完善页

## 6. Design Considerations

### 6.1 微信 API 约束

- `type="nickname"` 的 Input 组件仅在微信小程序中有效，H5 下降级为普通文本输入
- `openType="chooseAvatar"` 仅在微信小程序中有效，H5 下降级为普通文件选择
- `chooseAvatar` 返回的是微信临时路径，**必须上传到服务器**，临时路径在下次启动后失效

### 6.2 UI 规范

- 页面背景白色，简洁大方
- 头像区域居中，80px 圆形
- 使用 NutUI `Avatar` 组件展示头像预览
- 使用 NutUI `Button` + `Input` 组件
- 跳过链接使用灰色文字，居中

## 7. Technical Considerations

### 7.1 文件变更清单

| 文件 | 变更 |
|------|------|
| `server/src/modules/auth/dto/update-profile.dto.ts` | 新增 `avatarUrl` 字段 |
| `server/src/modules/auth/auth.service.ts` | `updateProfile` 方法支持 `avatarUrl` |
| `app/src/pages/login/login.tsx` | 修改登录成功后的路由判断逻辑 |
| `app/src/pages/login/profile-setup/profile-setup.tsx` | **新建** — 完善资料页面 |
| `app/src/pages/login/profile-setup/profile-setup.scss` | **新建** — 页面样式 |
| `app/src/pages/login/profile-setup/profile-setup.config.ts` | **新建** — 页面配置 |
| `app/src/app.config.ts` | 注册新页面路由 |
| `app/src/pages/profile/profile.tsx` | 头像区域添加 `chooseAvatar` + 上传功能 |

### 7.2 复用的现有设施

- `POST /files/upload` — 文件上传接口（已有）
- `uploadFile()` — 前端上传工具函数（已有）
- `PUT /auth/profile` — 资料更新接口（已有，需扩展 DTO）
- `updateProfile()` — 前端 API 调用（已有）
- `useAuthStore.setAuth()` — 状态更新（已有）

### 7.3 Taro 微信组件用法

```tsx
// 微信昵称输入（自动弹出微信昵称选择）
import { Input } from '@tarojs/components'
<Input type="nickname" placeholder="请输入昵称" onBlur={e => setNickname(e.detail.value)} />

// 微信头像选择（弹出微信头像选择器）
import { Button } from '@tarojs/components'
<Button openType="chooseAvatar" onChooseAvatar={e => handleAvatar(e.detail.avatarUrl)}>
  选择头像
</Button>
```

注意：这里使用的是 **Taro 原生组件**（`@tarojs/components`）而非 NutUI 组件，因为 `openType="chooseAvatar"` 和 `type="nickname"` 是微信平台特有的能力。

## 8. Success Metrics

1. 新注册用户中 >50% 在登录流程中填写了昵称
2. 新注册用户中 >30% 在登录流程中选择了头像
3. 头像成功上传到服务器，不使用微信临时链接
4. WeChat 构建 (`pnpm run build:weapp`) 无错误
5. 老用户登录体验不受影响（不显示资料完善页）

## 9. Open Questions

1. ~~H5 平台下 `type="nickname"` 和 `openType="chooseAvatar"` 不可用~~ — 本期仅需支持微信小程序，H5 按普通输入/文件选择处理即可
2. 未来是否需要添加第三方登录（如手机号直接登录、Apple ID 等）— 不在本期范围
