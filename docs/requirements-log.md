# 需求与 Bug 记录

> 记录用户提出的需求、对应改动与发现的 Bug，按**日期倒序**排列（最新在最上）。
> 每条尽量包含：背景 / 需求 / 处置 / 相关代码 / 状态。
> 状态标记：🟡 进行中 · ✅ 已完成 · 🔵 待验证 · 🔴 阻塞

---

## 2026-05-30

### [bug] 创建角色后登录态未刷新，弹窗仍显示「创建角色」✅
- **背景**：UI 模拟用户测试极简球员创建流程时发现。
- **现象**：新用户（userType=0、roles=[]）通过弹窗「创建球员角色」→ 极简页填写姓名+性别提交 → toast「已创建球员角色」→ `navigateBack` 回到「我的」。但本地登录态（`localStorage.tifo_auth`）仍为 `userType:0, roles:[]`，再次打开「切换角色」弹窗仍显示「+ 创建球员角色」，未识别为已拥有该角色。
- **根因**：极简创建页 `create.tsx`（以及球队 `form.tsx`）提交成功后只 `navigateBack`，没有刷新 auth store / 重新拉取用户角色，前端 roles 状态陈旧。
- **预期**：创建角色成功后刷新登录态（重新拉 `/auth/profile` 或更新 store 的 roles + userType），返回后弹窗应显示「球员」为可切换角色而非「创建」。
- **相关代码**：[app/src/pages/profile/player/create/create.tsx](app/src/pages/profile/player/create/create.tsx)、[app/src/pages/profile/team/form/form.tsx](app/src/pages/profile/team/form/form.tsx)、[app/src/pages/profile/role-switch-popup.tsx](app/src/pages/profile/role-switch-popup.tsx)、auth store。
- **状态**：✅ 已修复（PR #15, merge 63fb595）。`auth store` 新增 `refreshAuth()`（重拉 `/auth/profile` → setAuth roles/userType），`create.tsx` / 球队 `form.tsx` 提交成功后调用。UI 验证：新账号 uid48 创建后弹窗正确显「球员」可切换，`tifo_auth` 为 `userType:1, roles:['player']`。

### 角色创建「最小输入」改造 ✅
- **背景**：新用户创建球员 / 球队角色时被要求一次性填写大量信息（球员跨 5 个 Tab、含身份证号等 9+ 必填项；球队需名称 + 所在地 + 注册类型），创建门槛过高。
- **需求**：
  1. 「创建角色」时只需输入最少信息即可拥有该角色，完整资料延后到「编辑资料」/ 审核阶段补全。
  2. 球队保留单表单（用户认可），仅放宽必填项。
  3. 球员表单过多，单独做一个**极简创建页**（只填姓名 + 性别），不再跳转重型 5-Tab 引导页。
- **处置**：
  - 后端放宽 `CreateTeamDto`：仅 `teamName` 必填，`locationProvince` / `registrationTypes` / `competitions` 改为可选；`team.service.create()` 对 NOT NULL 字段默认填 `''` / `[]`。
  - `player.service.patchMyProfile()` 首次创建时补：upsert `player` 角色 + `userType 0→1`（对齐球队逻辑）。
  - 新增极简球员创建页 `app/src/pages/profile/player/create/`（姓名必填 + 性别，提交即建角色 → `navigateBack`）。
  - `role-switch-popup.tsx` 的 `CREATE_URL.player` 指向新页；`app.config.ts` 注册 `create/create`。
- **相关代码**：
  - [server/src/modules/team/dto/create-team.dto.ts](server/src/modules/team/dto/create-team.dto.ts)
  - [server/src/modules/team/team.service.ts](server/src/modules/team/team.service.ts)
  - [server/src/modules/player/player.service.ts](server/src/modules/player/player.service.ts)
  - [app/src/pages/profile/player/create/create.tsx](app/src/pages/profile/player/create/create.tsx)
  - [app/src/pages/profile/role-switch-popup.tsx](app/src/pages/profile/role-switch-popup.tsx)
  - [app/src/types/team.ts](app/src/types/team.ts)
- **验证**：`build:weapp` ✅、`server build` ✅；app 116/116 ✅、server 165/165 ✅。UI 全生命周期（用户模拟）：新账号→创建球员角色→弹窗显示「球员」可切换→补全资料→提交审核→管理员通过→公开列表可见（截图 `.playwright/screenshots/player-lifecycle-public-list.png`）。
- **状态**：✅ 已完成（PR #15, merge 63fb595）。

### 多角色架构 + 零身份创建角色入口 ✅
- **背景**：用户可同时拥有球员 / 球队 / 管理员多重身份，需支持角色切换与从「未选择身份」直接创建角色。
- **处置**：新增 `user_role_v2`（`UserRole`，唯一 `[userId, role]`）；`userType` 作为当前激活角色指针（0 未选 / 1 球员 / 2 球队 / 9 管理员）；profile 头部角色切换弹窗，未拥有角色时展示「创建 XX 角色」入口。
- **验证**：空白账号 → 创建球队 → `userType=2`、roles=team、弹窗显示「球队 + 创建球员角色」✅；空白账号 → 创建球员入口 → 引导页加载 ✅（本次改为极简页）。
- **状态**：✅ 已完成（Phase 1-7）

---

## 模板

```
## YYYY-MM-DD

### 标题 状态
- **背景**：
- **需求**：
- **处置**：
- **相关代码**：
- **验证**：
- **状态**：
```
