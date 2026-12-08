# 进度记录：角色创建「最小输入」改造

> 单独的进度文件，防止会话中断丢失上下文。最新状态在最上。
> 分支：`feat/minimal-role-creation`（已从 main 切出，代码改动均在此分支）。
> 文档（requirements-log.md 等纯文档）直接提交 main。

## 当前状态（2026-05-31）

Bug 已修复并经 UI 验证；球员 lifecycle 全流程 UI 测试通过。进行构建/单测/提交/PR。

### 待办 TODO
- [x] **修复**：创建角色成功后刷新 auth store
  - [x] auth store 新增 `refreshAuth()`（重新拉 `/auth/profile` → setAuth roles/userType）— `app/src/stores/auth.ts`
  - [x] `create.tsx` 提交成功后 `await refreshAuth()` 再 `navigateBack`
  - [x] 球队 `form.tsx` 提交成功后同样 `refreshAuth()`（含 useCallback deps）
  - [x] `get_errors` 校验通过
- [x] 重新 UI 测试：新账号 13522223333(uid48) → 创建球员角色「李大锤」→ 返回 → 弹窗显示「球员」可切换 ✅，`tifo_auth` 现 `userType:1, roles:['player']` ✅
- [x] 继续球员 lifecycle UI 全流程测试 ✅
  - 极简创建（姓名+性别）→ 补全资料（基础 idNumber / 位置 11人制+中锋 / 户籍 北京市）→ 档案评分 35→60 分、状态「审核中」
  - admin 端（球员审核）查看详情「李大锤」→ 通过 → 「已通过」列表确认（auditStatus=1）
  - app 发现页「球员」Tab：李大锤(中锋|170cm·65kg|11人制) 出现在公开列表首位 ✅
  - 截图：`.playwright/screenshots/player-lifecycle-public-list.png`
- [ ] `build:weapp` 验证
- [ ] app/server 单测
- [ ] 提交 commit 到 feature 分支
- [ ] push + 开 PR + subagent review + merge commit

## 决策记录 (Decisions)
- **D1 极简创建与完整资料分离**：拥有角色（最小输入：球员=姓名+性别；球队=队名）与「完整可审核资料」解耦。严格校验放到提交审核阶段（球员 `submitForReview` 服务端校 missing[]，球队靠管理员审核）。
- **D2 球队保留单表单**：用户认可球队单表单，仅放宽必填（去掉所在地/注册类型必填）；球员表单过多，单独做极简创建页，不复用 5-Tab 引导页。
- **D3 NOT NULL 字段默认值**：TeamProfile.locationProvince/registrationTypes/competitions 为 NOT NULL，`team.service.create()` 缺省填 ''/[]，避免 DB 约束报错。
- **D4 创建后刷新登录态**：抽 `refreshAuth()` 到 auth store（单一实现，create.tsx + team form 复用，符合极简/零重复原则），重新拉 `/auth/profile` 更新 roles+userType，修复弹窗陈旧 bug。不在各页各写一遍刷新逻辑。
- **D5 create-team.dto teamName 报错**：TS 语言服务缓存陈旧；`nest build` 实际通过；create-player.dto 同写法不报错，故不加 `!`，保持与现有代码一致。

### 已完成 DONE
- [x] 极简球员创建页 `app/src/pages/profile/player/create/{create.tsx,create.config.ts,create.scss}`
- [x] 注册页面到 `app.config.ts`（player 分包加 `create/create`）
- [x] `role-switch-popup.tsx` 的 `CREATE_URL.player` 指向新页
- [x] 后端放宽 `CreateTeamDto`（仅 teamName 必填）+ `team.service.create()` 默认填 ''/[]
- [x] `player.service.patchMyProfile()` 首次创建补 player 角色 + userType 0→1
- [x] `CreateTeamPayload` 三字段改可选（types/team.ts）
- [x] 球队 form 去掉 所在地/注册类型 必填
- [x] 构建：build:weapp ✅、server build ✅（create-team.dto teamName 报错为 TS 缓存陈旧，server build 实际通过）
- [x] 单测：app 116/116 ✅、server 165/165 ✅
- [x] UI 测试（首轮）：新账号 13511112222（userId 47）经弹窗→极简页→提交→toast「已创建球员角色」→navigateBack ✅
- [x] 文档 `docs/requirements-log.md` 已提交 main（含本次需求 + 发现的 bug）

### 已知 BUG（已修复）
- 创建角色后 `localStorage.tifo_auth` 仍 `userType:0, roles:[]`，弹窗仍显「创建球员角色」。根因：create/form 提交后只 navigateBack 未刷新 auth。修复：新增 `refreshAuth()` 并在两处创建成功后调用。已 UI 验证（新账号 uid48 创建后弹窗正确显示「球员」可切换）。详见 requirements-log.md。

## 测试数据
- password=123456：admin 13800000000、player 13800000001(uid40)、team 13800000002(uid41)
- 本次 UI 测试新账号：13511112222(uid47, 现 userType0/roles=[]，已建 player profile 但前端态未刷新)
- 浏览器页：H5 app=456f95fe-e74d-4f32-9490-1c55b7f3f119；admin=9414bded-f129-4aec-94ed-0a94cf3a24a0
- 环境：server :3000、H5 :10086、admin :5173（均 watch 模式运行中）

## 关键文件（本分支改动）
- `app/src/pages/profile/player/create/` (新增页面)
- `app/src/pages/profile/role-switch-popup.tsx`
- `app/src/pages/profile/team/form/form.tsx`
- `app/src/pages/profile/profile-header.tsx`、`profile.scss`
- `app/src/app.config.ts`、`app/src/types/team.ts`、`app/src/stores/auth.ts`
- `server/src/modules/team/dto/create-team.dto.ts`、`team.service.ts`
- `server/src/modules/player/player.service.ts`
- `server/src/modules/auth/auth.service.ts`、`auth.service.spec.ts`
