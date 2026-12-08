# 登录时收集微信昵称和头像 — 实现任务列表

> **Feature**: wechat-profile-collect
> **Created**: 2026-03-15
> **Design Doc**: [design.md](design.md)

---

## Tasks

### Phase 1: 后端接口扩展

**Status**: Not Started
**Progress**: 0/3 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 1.0 扩展 `PUT /auth/profile` 接口支持 `avatarUrl`
  - **Relevant Documentation:**
    - `docs/features/wechat-profile-collect/design.md` — 4.3 节后端接口变更
    - `server/docs/AGENTS.md` — 服务端架构概览
    - `server/docs/architecture.md` — NestJS 模块结构、DTO 模式
    - `server/docs/implementation.md` — 现有模块实现细节
    - `AGENTS.md` — 项目整体架构
  - [ ] 1.1 在 `server/src/modules/auth/dto/update-profile.dto.ts` 中新增 `avatarUrl` 字段
    - 已有文件中已有 `nickname` 字段
    - 新增 `@IsOptional() @IsString() @MaxLength(500) avatarUrl?: string`
    - 实际修改仅需几行
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.2 在 `server/src/modules/auth/auth.service.ts` 的 `updateProfile()` 方法中支持 `avatarUrl`
    - 修改已有的 `updateProfile()` 方法
    - 在 `prisma.user.update()` 的 `data` 对象中新增 `avatarUrl` 条件写入：`...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl })`
    - 确保 `select` 中包含 `avatarUrl: true`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.3 创建阶段完成摘要
    - 创建 `docs/tasks/TASK-1.0-BACKEND-PROFILE-AVATAR-COMPLETION-SUMMARY.md`
    - 包含：修改的文件、DTO 变更、测试验证
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

> **并行说明**: 1.1 和 1.2 为顺序执行（1.2 依赖 1.1 的 DTO 定义）。Phase 1 整体可与 Phase 2 的 2.1-2.3（新页面创建）并行，因为它们修改不同项目。

---

### Phase 2: 完善资料页面

**Status**: Not Started
**Progress**: 0/8 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 2.0 创建"完善资料"页面
  - **Relevant Documentation:**
    - `docs/features/wechat-profile-collect/design.md` — 4.2 节页面结构、6.1 微信 API 约束、6.2 UI 规范、7.3 Taro 微信组件用法
    - `app/docs/AGENTS.md` — App 架构概览、路径别名
    - `AGENTS.md` — Taro 组件用法、NutUI 约定、页面 config 要求
  - [ ] 2.1 在 `app/src/app.config.ts` 的 `pages` 数组中注册新页面路由
    - 在 `pages` 数组中添加 `'pages/login/profile-setup/profile-setup'`
    - 放在 `pages/login/login` 之后
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.2 创建页面配置文件 `app/src/pages/login/profile-setup/profile-setup.config.ts`
    - 使用 `definePageConfig({ navigationBarTitleText: '完善资料' })`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.3 创建页面样式文件 `app/src/pages/login/profile-setup/profile-setup.scss`
    - `.profile-setup`: 白色背景、`min-height: 100vh`、`padding: 40px 24px`
    - `.profile-setup__avatar-area`: 居中、`margin-bottom: 24px`
    - `.profile-setup__avatar-wrapper`: `width: 80px`、`height: 80px`、`border-radius: 50%`、`overflow: hidden`、居中、灰色背景（无头像时）
    - `.profile-setup__avatar-hint`: 灰色 13px 文字、居中、`margin-top: 8px`
    - `.profile-setup__form`: 表单区域、`margin-bottom: 32px`
    - `.profile-setup__label`: 14px `#333` 标签文字
    - `.profile-setup__input`: 样式参考 NutUI Input（底线型）
    - `.profile-setup__skip`: 灰色 14px 居中文字链接、`margin-top: 16px`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.4 创建页面组件 `app/src/pages/login/profile-setup/profile-setup.tsx`
    - **Imports**:
      - `{ useState } from 'react'`
      - `{ View, Text, Button as TaroButton, Input as TaroInput, Image } from '@tarojs/components'` — 使用 Taro 原生组件（需要 `openType="chooseAvatar"` 和 `type="nickname"`）
      - `Taro from '@tarojs/taro'`
      - `{ Button, Avatar } from '@nutui/nutui-react-taro'` — NutUI 组件用于按钮和头像展示
      - `{ useAuthStore } from '@/stores/auth'`
      - `{ updateProfile } from '@/services/auth.service'`
      - `{ uploadFile } from '@/services/file.service'`
      - `* as authService from '@/services/auth.service'`
    - **State**:
      - `nicknameValue: string` — 昵称输入值
      - `avatarTempUrl: string | null` — 头像临时路径（上传前预览用）
      - `avatarServerUrl: string | null` — 头像服务器路径（上传成功后）
      - `loading: boolean` — 提交中状态
    - **handleChooseAvatar**:
      - 回调接收 `e.detail.avatarUrl`（微信临时路径）
      - 设置 `avatarTempUrl` 用于预览
      - 调用 `uploadFile(e.detail.avatarUrl, 'avatar')` 上传
      - 成功后设置 `avatarServerUrl`
      - 失败时 toast 提示
    - **handleSave**:
      - 构建 payload：`{ nickname: nicknameValue.trim() || undefined, avatarUrl: avatarServerUrl || undefined }`
      - 如果有数据，调用 `updateProfile(payload)` + `setAuth({ nickname, avatarUrl })`
      - 调用 `finalizeAndRoute()` 完成后续
    - **handleSkip**:
      - 直接调用 `finalizeAndRoute()`
    - **finalizeAndRoute**:
      - 从 auth store 读取 `pendingUserType`
      - 如果有 `pendingUserType && pendingUserType !== 0 && userType === 0`，调用 `authService.setUserType({ userType: pendingUserType })`，`setAuth({ userType, pendingUserType: null })`
      - 根据最终 `userType` 路由：1 → player form, 2 → team form, else → home
      - 使用 `Taro.redirectTo`
    - **JSX 结构**:
      ```tsx
      <View className="profile-setup">
        {/* 头像区域 */}
        <View className="profile-setup__avatar-area">
          <TaroButton className="profile-setup__avatar-wrapper" openType="chooseAvatar" onChooseAvatar={handleChooseAvatar}>
            {avatarTempUrl
              ? <Image src={avatarTempUrl} mode="aspectFill" style={{ width: '100%', height: '100%' }} />
              : <Avatar size="large" background="#e8e8e8">+</Avatar>}
          </TaroButton>
          <Text className="profile-setup__avatar-hint">点击选择头像</Text>
        </View>

        {/* 昵称输入 */}
        <View className="profile-setup__form">
          <Text className="profile-setup__label">昵称</Text>
          <TaroInput
            type="nickname"
            placeholder="请输入昵称"
            maxlength={50}
            value={nicknameValue}
            onBlur={e => setNicknameValue(e.detail.value)}
          />
        </View>

        {/* 操作按钮 */}
        <Button type="primary" block loading={loading} onClick={handleSave}>
          保存并继续
        </Button>
        <Text className="profile-setup__skip" onClick={handleSkip}>
          跳过
        </Text>
      </View>
      ```
    - **注意**: 使用 Taro 原生 `Button` 和 `Input`（`@tarojs/components`）的 `openType` 和 `type="nickname"` 能力，NutUI 组件不支持这些微信专属 prop
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.5 修改 `app/src/pages/login/login.tsx` 中的登录成功路由逻辑
    - 在 `handleGetPhoneNumber` 函数中：
    - 登录成功后（`setAuth` 之后），判断是否为新用户需要完善资料：
      ```typescript
      // 新用户（userType===0 且无 nickname）→ 跳转到完善资料页
      if (res.userType === 0 && !res.nickname) {
        Taro.redirectTo({ url: '/pages/login/profile-setup/profile-setup' })
        return
      }
      ```
    - 原有的 `setUserType` 和 `routeByUserType` 逻辑保持不变（老用户走这条路径）
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.6 构建验证
    - 运行 `cd app && pnpm run build:weapp` 确认无编译错误
    - 运行 `cd app && pnpm test` 确认测试通过
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.7 创建阶段完成摘要
    - 创建 `docs/tasks/TASK-2.0-PROFILE-SETUP-PAGE-COMPLETION-SUMMARY.md`
    - 包含：新建的文件、登录判断逻辑、微信组件用法、路由流程
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

> **并行说明**: 2.1 + 2.2 + 2.3 为页面基础设施（可并行），2.4 依赖 2.1-2.3 完成，2.5 独立于 2.4（修改不同文件），但逻辑上需要 2.4 的页面存在才有意义。建议 2.1-2.3 并行后顺序执行 2.4 和 2.5。

---

### Phase 3: "我的"页面头像修改

**Status**: Not Started
**Progress**: 0/4 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 3.0 在 profile 页面添加头像点击修改功能
  - **Relevant Documentation:**
    - `docs/features/wechat-profile-collect/design.md` — 4.4 节"我的"页面头像修改
    - `docs/features/profile-redesign/design.md` — profile 页面布局参考
    - `app/docs/AGENTS.md` — 组件模式、服务调用
    - `AGENTS.md` — NutUI 约定、Auth store 用法
  - [ ] 3.1 在 `app/src/pages/profile/profile.tsx` 中修改头像区域
    - 将头像的 `<View className="profile-header__avatar">` 包装为 Taro 原生 `<Button openType="chooseAvatar" onChooseAvatar={handleChooseAvatar}>`
    - 需要从 `@tarojs/components` 导入 `Button as TaroButton`
    - 导入 `uploadFile` from `@/services/file.service`
    - **handleChooseAvatar** 实现：
      - 接收 `e.detail.avatarUrl`（微信临时路径）
      - 调用 `uploadFile(e.detail.avatarUrl, 'avatar')` 上传到服务器
      - 成功后调用 `updateProfile({ avatarUrl: serverUrl })`（已有 import）
      - 调用 `setAuth({ avatarUrl: serverUrl })` 更新本地状态
      - Toast 提示"头像已更新"
      - 失败时 Toast 提示"上传失败"
    - 用 `<TaroButton>` 包裹头像区域时，需清除 Taro Button 默认样式（`style={{ padding: 0, margin: 0, border: 'none', background: 'none', lineHeight: 'normal' }}`）
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.2 构建验证
    - 运行 `cd app && pnpm run build:weapp` 确认无编译错误
    - 运行 `cd app && pnpm test` 确认测试通过
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.3 创建阶段完成摘要
    - 创建 `docs/tasks/TASK-3.0-PROFILE-AVATAR-EDIT-COMPLETION-SUMMARY.md`
    - 包含：修改的文件、chooseAvatar 用法、上传流程
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

## 跨阶段并行说明

| 并行组 | 可并行的任务 | 前置依赖 |
|--------|-------------|---------|
| Cross-Phase A | Phase 1 (后端 DTO 扩展) 与 Phase 2 的 2.1-2.3 (页面基础设施) | 无依赖，修改不同项目 |
| Phase 2 内 | 2.1 / 2.2 / 2.3 三个文件可并行创建 | 无互相依赖 |
| Sequential | 2.4 (页面组件) → 2.5 (登录逻辑) → 2.6 (验证) | 2.4 依赖 2.1-2.3，2.5 可独立但逻辑上在 2.4 之后 |
| Sequential | Phase 3 在 Phase 1 完成后开始 | 3.1 需要后端 `avatarUrl` 字段可用 |
