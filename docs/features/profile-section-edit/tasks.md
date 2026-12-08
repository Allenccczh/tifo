# Profile 分 Section 编辑重构 — 任务列表

> Feature: `profile-section-edit`
> Design: `docs/features/profile-section-edit/design.md`

## Tasks

### Phase 1: 后端 PATCH 接口与提交审核

**Status**: Completed
**Progress**: 5/5 tasks complete (100%)
**Phase Started**: 2026-03-14 23:30:00 UTC+8
**Phase Completed**: 2026-03-14 23:35:00 UTC+8

- [x] 1.0 新增 PUT /players/me/partial 和 POST /players/me/submit 端点
  - **Relevant Documentation:**
    - `docs/features/profile-section-edit/design.md` — FR-13~FR-21, 技术设计 6.1~6.2
    - `server/docs/architecture.md` — NestJS 模块结构、控制器/服务分层
    - `server/docs/implementation.md` — 现有模块实现模式
    - `server/docs/AGENTS.md` — 服务端概览与常用命令
    - `AGENTS.md` — 项目总概览
  - [x] 1.1 创建 PatchPlayerDto
    - 新建 `server/src/modules/player/dto/patch-player.dto.ts`
    - 使用显式字段定义（全字段可选），因 PartialType 有 TS 类型推断问题
    - **Started**: 2026-03-14 23:30:00 UTC+8
    - **Completed**: 2026-03-14 23:31:00 UTC+8
    - **Duration**: 1m
  - [x] 1.2 在 PlayerService 中实现 patchMyProfile 方法
    - 使用 findUnique + create/update 模式替代 upsert（因 Prisma upsert 的 create 分支要求所有必填字段）
    - create 分支提供合理默认值，dto 字段覆盖
    - **Started**: 2026-03-14 23:31:00 UTC+8
    - **Completed**: 2026-03-14 23:33:00 UTC+8
    - **Duration**: 2m
  - [x] 1.3 在 PlayerService 中实现 submitForReview 方法
    - 已实现必填字段校验 + auditStatus 设置
    - **Started**: 2026-03-14 23:31:00 UTC+8
    - **Completed**: 2026-03-14 23:33:00 UTC+8
    - **Duration**: 2m
  - [x] 1.4 在 PlayerController 中添加端点
    - 使用 `@Put('me/partial')` 替代 `@Patch('me')`（微信小程序不支持 PATCH HTTP 方法）
    - `@Post('me/submit')` 端点已添加
    - **Started**: 2026-03-14 23:33:00 UTC+8
    - **Completed**: 2026-03-14 23:34:00 UTC+8
    - **Duration**: 1m
  - [x] 1.5 服务端构建验证
    - `pnpm run build` 编译通过
    - **Started**: 2026-03-14 23:34:00 UTC+8
    - **Completed**: 2026-03-14 23:35:00 UTC+8
    - **Duration**: 1m

---

### Phase 2: 前端 API 层与 Profile 页重构

**Status**: Completed
**Progress**: 6/6 tasks complete (100%)
**Phase Started**: 2026-03-14 23:35:00 UTC+8
**Phase Completed**: 2026-03-14 23:38:00 UTC+8

- [x] 2.0 前端 API 函数与 Profile 页面重构
  - **Relevant Documentation:**
    - `docs/features/profile-section-edit/design.md` — FR-1~FR-6, 技术设计 6.4
    - `app/docs/architecture.md` — Taro 应用结构、页面模式
    - `app/docs/implementation.md` — 现有 service/组件实现模式
    - `app/docs/AGENTS.md` — 前端概览
    - `AGENTS.md` — 项目总概览
  - [x] 2.1 在 player.service.ts 中添加 API 函数
    - `patchMyPlayer` → `PUT /players/me/partial`
    - `submitPlayerForReview` → `POST /players/me/submit`
    - **Started**: 2026-03-14 23:35:00 UTC+8
    - **Completed**: 2026-03-14 23:35:30 UTC+8
    - **Duration**: 30s
  - [x] 2.2 Profile 卡片组件（内联在 profile.tsx 中）
    - 未单独抽组件，直接在 profile.tsx 内用 `.profile-card` 样式实现
    - **Started**: 2026-03-14 23:35:30 UTC+8
    - **Completed**: 2026-03-14 23:36:00 UTC+8
    - **Duration**: 30s
  - [x] 2.3 重构 profile.tsx 页面（球员视图）
    - 使用 `useDidShow` 刷新 profile 数据
    - 5 个 section 卡片 + 审核状态 + 提交按钮
    - **Started**: 2026-03-14 23:36:00 UTC+8
    - **Completed**: 2026-03-14 23:37:00 UTC+8
    - **Duration**: 1m
  - [x] 2.4 添加 profile.scss 卡片布局样式
    - **Started**: 2026-03-14 23:37:00 UTC+8
    - **Completed**: 2026-03-14 23:37:30 UTC+8
    - **Duration**: 30s
  - [x] 2.5 注册新页面路由到 app.config.ts
    - 5 个编辑页路由已注册
    - **Started**: 2026-03-14 23:37:30 UTC+8
    - **Completed**: 2026-03-14 23:37:45 UTC+8
    - **Duration**: 15s
  - [x] 2.6 前端构建验证
    - `build:weapp` 通过，`pnpm test` 8/8 通过
    - **Started**: 2026-03-14 23:37:45 UTC+8
    - **Completed**: 2026-03-14 23:38:00 UTC+8
    - **Duration**: 15s

---

### Phase 3: 5 个 Section 独立编辑页

**Status**: Completed
**Progress**: 8/8 tasks complete (100%)
**Phase Started**: 2026-03-14 23:38:00 UTC+8
**Phase Completed**: 2026-03-14 23:40:00 UTC+8

- [x] 3.0 创建 5 个独立编辑页面
  - **Relevant Documentation:**
    - `docs/features/profile-section-edit/design.md` — FR-7~FR-12, 技术设计 6.3/6.5
    - `app/docs/architecture.md` — Taro 页面结构与组件模式
    - `app/docs/implementation.md` — 现有页面实现模式
    - `AGENTS.md` — 页面 config 文件规范
  - [x] 3.1 创建共享工具函数
    - `app/src/pages/player/edit/utils.ts` 已创建
    - 包含 `mapProfileToForm` 和 `useEditSection` hook
    - **Started**: 2026-03-14 23:38:00 UTC+8
    - **Completed**: 2026-03-14 23:38:30 UTC+8
    - **Duration**: 30s
  - **Parallel Group A** (3.1 完成后，以下 5 个编辑页可并行):
    - [x] 3.2 创建基本信息编辑页
      - `basic.tsx` + `basic.config.ts` 已创建，复用 StepBasicInfo 组件
      - **Started**: 2026-03-14 23:38:30 UTC+8
      - **Completed**: 2026-03-14 23:39:00 UTC+8
      - **Duration**: 30s
    - [x] 3.3 创建教育与地区编辑页
      - `location.tsx` + `location.config.ts` 已创建，复用 StepLocation 组件
      - **Started**: 2026-03-14 23:38:30 UTC+8
      - **Completed**: 2026-03-14 23:39:00 UTC+8
      - **Duration**: 30s
    - [x] 3.4 创建比赛与位置编辑页
      - `position.tsx` + `position.config.ts` 已创建，复用 StepPosition 组件 + 字典加载
      - **Started**: 2026-03-14 23:38:30 UTC+8
      - **Completed**: 2026-03-14 23:39:00 UTC+8
      - **Duration**: 30s
    - [x] 3.5 创建职业经历编辑页
      - `career.tsx` + `career.config.ts` 已创建，复用 StepCareer 组件
      - **Started**: 2026-03-14 23:38:30 UTC+8
      - **Completed**: 2026-03-14 23:39:00 UTC+8
      - **Duration**: 30s
    - [x] 3.6 创建高光与求职编辑页
      - `highlights.tsx` + `highlights.config.ts` 已创建，复用 StepHighlights 组件
      - **Started**: 2026-03-14 23:38:30 UTC+8
      - **Completed**: 2026-03-14 23:39:00 UTC+8
      - **Duration**: 30s
  - [x] 3.7 前端构建与测试验证
    - `build:weapp` 通过，`pnpm test` 8/8 通过
    - **Started**: 2026-03-14 23:39:00 UTC+8
    - **Completed**: 2026-03-14 23:39:30 UTC+8
    - **Duration**: 30s
  - [x] 3.8 Phase 3 完成总结
    - 服务端 + 前端构建均通过，测试不回归
    - **Started**: 2026-03-14 23:39:30 UTC+8
    - **Completed**: 2026-03-14 23:40:00 UTC+8
    - **Duration**: 30s
