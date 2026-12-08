# 球员表单草稿自动保存与同步 — 任务列表

> Feature: `player-form-draft`
> Design: `docs/features/player-form-draft/design.md`

## Tasks

### Phase 1: 服务端草稿 API

**Status**: Not Started
**Progress**: 0/6 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 1.0 服务端 PlayerDraft 模型与 API
  - **Relevant Documentation:**
    - `docs/features/player-form-draft/design.md` — 功能需求与技术设计
    - `server/docs/architecture.md` — NestJS 模块结构、控制器/服务分层
    - `server/docs/implementation.md` — 现有模块实现模式
    - `server/docs/AGENTS.md` — 服务端概览与常用命令
    - `AGENTS.md` — 项目总概览
  - [ ] 1.1 新增 `PlayerDraft` Prisma 模型并迁移数据库
    - 在 `server/prisma/schema.prisma` 末尾添加 `PlayerDraft` 模型（`userId` 唯一、`step` Int、`data` Json、时间戳）
    - 在 `User` 模型上添加 `playerDraft PlayerDraft?` 反向关系
    - 运行 `pnpm run db:migrate`（迁移名：`add_player_draft`）
    - 运行 `pnpm run db:generate` 重新生成 Prisma Client
    - 验证：`pnpm run db:studio` 查看 PlayerDraft 表已创建
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.2 创建 `SaveDraftDto` 校验类
    - 新建 `server/src/modules/player/dto/save-draft.dto.ts`
    - 包含 `step: number`（`@IsInt()`、`@Min(0)`、`@Max(4)`）和 `data: object`（`@IsObject()`）
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - **Parallel Group A** (1.1 和 1.2 完成后):
    - [ ] 1.3 在 `PlayerService` 中实现草稿 CRUD 方法
      - `getDraft(userId: number)` — `prisma.playerDraft.findUnique({ where: { userId } })`，不存在返回 `null`
      - `saveDraft(userId: number, dto: SaveDraftDto)` — `prisma.playerDraft.upsert()`，`create` 和 `update` 都写入 `step`、`data`
      - `deleteDraft(userId: number)` — `prisma.playerDraft.deleteMany({ where: { userId } })`（用 deleteMany 避免不存在时报错）
      - 在现有 `create()` 方法的事务末尾添加 `prisma.playerDraft.deleteMany({ where: { userId } })`
      - 在现有 `updateMyProfile()` 方法的事务末尾添加 `prisma.playerDraft.deleteMany({ where: { userId } })`
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
    - [ ] 1.4 在 `PlayerController` 中添加 3 个草稿端点
      - `@Get('draft') getDraft(@CurrentUser() user)` — 调用 `service.getDraft(user.id)`
      - `@Put('draft') saveDraft(@CurrentUser() user, @Body() dto: SaveDraftDto)` — 调用 `service.saveDraft(user.id, dto)`
      - `@Delete('draft') deleteDraft(@CurrentUser() user)` — 调用 `service.deleteDraft(user.id)`
      - **注意**：这三个路由须在 `@Get(':id')` 之前注册，否则 `'draft'` 会被当作 `:id` 参数
      - 所有端点需要登录认证（默认行为，不加 `@Public()`）
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
  - [ ] 1.5 服务端草稿 API 测试
    - 用 `pnpm run start:dev` 启动服务器
    - 手动或脚本测试：PUT 保存草稿 → GET 获取草稿 → DELETE 删除草稿
    - 验证 POST /players 创建后草稿被自动清除
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.6 Phase 1 完成总结
    - 创建 `docs/tasks/TASK-1.0-SERVER-DRAFT-API-COMPLETION-SUMMARY.md`
    - 包含：实现内容、关键文件、数据库变更、测试结果
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 2: 前端草稿同步集成

**Status**: Not Started
**Progress**: 0/5 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 2.0 前端接入服务端草稿 API
  - **Relevant Documentation:**
    - `docs/features/player-form-draft/design.md` — 同步流程与恢复优先级
    - `app/docs/architecture.md` — Taro 应用结构、页面与组件模式
    - `app/docs/implementation.md` — 现有 service/hook 实现模式
    - `app/docs/AGENTS.md` — 前端概览与常用命令
    - `AGENTS.md` — 项目总概览
  - [ ] 2.1 在 `player.service.ts` 中添加草稿 API 函数
    - `getDraft(): Promise<{ step: number; data: object; updatedAt: string } | null>` — `GET /players/draft`
    - `saveDraftToServer(params: { step: number; data: object }): Promise<void>` — `PUT /players/draft`
    - `deleteDraftFromServer(): Promise<void>` — `DELETE /players/draft`
    - 函数命名带 `Server` 后缀，与本地 Storage 操作区分
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.2 修改 `usePlayerForm.ts` — 页面加载时恢复草稿
    - 在 `useLoad` 中，现有本地草稿恢复逻辑之后，添加 `getDraft()` 调用
    - 如果服务端返回草稿（非 null），用服务端数据覆盖 form 和 step（优先级高于本地）
    - 如果 `getDraft()` 网络失败，静默 catch，使用已恢复的本地草稿
    - 编辑模式（`isEdit = true`）下跳过服务端草稿加载
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.3 修改 `usePlayerForm.ts` — 下一步时同步到服务端
    - 在 `goNext` 函数中，校验通过并 `setStep` 之后，添加 fire-and-forget 同步调用
    - 调用方式：`saveDraftToServer({ step: nextStep, data: formRef.current }).catch(() => {})`
    - 编辑模式下跳过同步
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.4 修改 `usePlayerForm.ts` — 提交后清理
    - 在 `handleSubmit` 的 `doSubmit` 成功逻辑中，现有 `removeStorageSync` 之后，添加 `deleteDraftFromServer().catch(() => {})` 静默清理
    - （服务端 create/update 已自动删除草稿，前端这一步是双保险）
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.5 Phase 2 完成总结
    - 创建 `docs/tasks/TASK-2.0-FRONTEND-DRAFT-SYNC-COMPLETION-SUMMARY.md`
    - 包含：修改文件清单、同步流程、静默失败策略、测试场景
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 3: 端到端验证

**Status**: Not Started
**Progress**: 0/3 tasks complete (0%)
**Phase Started**: TBD
**Phase Completed**: TBD

- [ ] 3.0 端到端验证与构建
  - **Relevant Documentation:**
    - `docs/features/player-form-draft/design.md` — 完整流程与成功指标
    - `app/docs/testing.md` — 前端测试模式
    - `server/docs/testing.md` — 后端测试模式
    - `AGENTS.md` — 项目构建命令
  - [ ] 3.1 构建验证
    - 服务端：`cd server && pnpm run build` 确认编译通过
    - 前端：`cd app && pnpm run build:weapp` 确认编译通过
    - 前端测试：`cd app && pnpm test` 确认现有测试不回归
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.2 端到端场景验证
    - 场景 1：新用户填写 step 0 → 点击下一步 → 检查 Prisma Studio 中 PlayerDraft 表有记录
    - 场景 2：杀死小程序 → 重新打开 → 数据和步骤恢复
    - 场景 3：提交审核成功 → 检查 PlayerDraft 表记录已删除、本地 Storage 已清除
    - 场景 4：断网点击下一步 → 不报错、恢复网络后下一步能同步
    - 场景 5：编辑模式下点击下一步 → 不创建服务端草稿
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.3 Phase 3 完成总结
    - 创建 `docs/tasks/TASK-3.0-E2E-VALIDATION-COMPLETION-SUMMARY.md`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
