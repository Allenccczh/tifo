# 账号生命周期

一个 TiFo 账号从创建到注销的完整路径，以及每个阶段由哪段代码决定。

> 本文描述的是 **2026-08-24 时点 `main` 分支的实际实现**，不是设计意图。代码与本文不一致时以代码为准，并请回来修正本文。

## 全景图

```mermaid
flowchart TD
    Guest([游客<br/>可浏览，不可操作])

    Guest -->|微信授权登录<br/>code2session| New
    Guest -->|手机号+密码<br/>号码从未注册| NewPwd

    New["空壳账号<br/>openid + phone<br/>password = NULL<br/>userType = 0 无身份"]
    NewPwd["空壳账号<br/>openid = phone_xxx<br/>password 已设<br/>userType = 0 无身份"]

    New --> Fill
    NewPwd --> Fill
    Fill{"填写档案"}

    Fill -->|建球员档案| RP["挂 player 身份<br/>（乐观授予，不等审核）"]
    Fill -->|建球队档案| RT["挂 team 身份"]

    RP --> Audit
    RT --> Audit

    Audit["档案进审核队列<br/>auditStatus = 0 待审"]
    Audit -->|approve| A1["1 已通过<br/>对外可见"]
    Audit -->|reject + 理由| A2["2 已驳回"]
    A1 -->|takedown| A3["3 已下架"]
    A1 -->|report_reject + 理由| Audit
    A2 -->|改完重新提交| Audit

    A1 --> Live
    RP -.-> Live
    RT -.-> Live
    Live(("正常使用中"))

    Live -->|持有多身份时切换<br/>只能切已持有的<br/>重新签发 token| Live
    Live -->|现任管理员在后台授予<br/>对方需重新登录才生效| Admin["+ admin 身份"]
    Admin -->|撤销<br/>拦截最后一名管理员| Live

    Live -->|我的 - 账户管理 - 更新密码<br/>微信手机号授权验证本人| SetPwd["password 已设<br/>可用手机号+密码登录后台"]
    SetPwd --> Live

    Live -->|我的 - 账户管理 - 注销账户<br/>影响清单 + 勾选 + 二次确认| Del
    Del["立即硬删除，无冷静期<br/>档案/收藏/投递/文件全清<br/>聊天消息保留在对方会话<br/>拦截最后一名管理员"]
    Del --> Gone([账号消失<br/>同一微信可重新注册])
    Gone -.->|从头开始| Guest

    Blocked["无密码账号用手机号登录<br/>401 拒绝，不写入密码<br/>限流 5次/分/IP · 5次/5分/手机号"]
    New -.->|攻击面已封 #144| Blocked
    Blocked -.->|引导| SetPwd

    Live -->|后台 用户管理 - 编辑用户<br/>关闭「启用」开关| Dead
    Dead["isActive = false 停用<br/>登录被拒（403 账号已被停用）<br/>已签发 token 下次请求即失效<br/>重新开启即恢复"]
    Dead -->|后台重新开启「启用」| Live

    style Guest fill:#e8e8e8,stroke:#999
    style Live fill:#d4edda,stroke:#28a745,stroke-width:2px
    style Admin fill:#f8d7da,stroke:#dc3545
    style Del fill:#fff3cd,stroke:#ffc107
    style Gone fill:#e8e8e8,stroke:#999
    style Blocked fill:#f8d7da,stroke:#dc3545,stroke-dasharray: 4 4
    style Dead fill:#f0f0f0,stroke:#bbb,stroke-dasharray: 4 4
```

## 1. 创建

两条入口，都落到同一张 `User` 表。

**微信授权（主路径）** — `AuthService.loginByWechat` → `resolveWechatUser`。拿 `code` 换 `openid`，若客户端同时传了 `phoneCode` 则换取手机号一并存下。建号时只写 `openid` / `unionid` / `phone`，**`password` 为 NULL**，`userType = 0`。

**手机号直接注册** — `AuthService.loginByPhone` 的 A 分支。手机号从未出现过时就地建号，`openid` 记为 `phone_<号码>`，密码当场 bcrypt 存下。小程序里基本不走这条。

两种账号刚建出来都是空壳：没有任何身份，`userType = 0`，能浏览但做不了受保护的操作（前端由 `utils/guestGuard.ts` 拦，后端由 `RolesGuard` 拦）。

## 2. 获得身份

**身份不是选出来的，是建档建出来的。**

用户提交球员或球队档案时，`PlayerService` / `TeamService` 在同一个事务里 `userRole.upsert` 挂上对应身份。注释写得很清楚：*optimistic — independent of audit status*，**不等审核通过就授予**。

因此一个账号可以同时持有 `player` 和 `team`。`userType` 只是「当前用哪个身份在看」的指针，不是权限本身 —— 真正的权限判定看的是身份集合：

- `RolesGuard`：`requiredRoles.some(role => user?.roles?.includes(role))`
- `AuthService.setActiveRole`：只能切到**已持有**的身份，否则 `ForbiddenException('当前账号不具备该身份')`

切换身份会重新签发 token，因为身份编在 JWT 里。

## 3. 审核

档案提交后进入审核队列，`auditStatus` 由管理员在后台流转（`AdminService` 的 `AUDIT_TRANSITIONS`）：

| 动作 | 结果状态 | 要求 |
|---|---|---|
| `approve` | `1` 已通过 | 清除驳回理由 |
| `reject` | `2` 已驳回 | **必须填理由** |
| `takedown` | `3` 已下架 | 仅对已通过的档案 |
| `report_reject` | `0` 回到待审 | 必须填理由；仅对已通过的档案 |

每次变更写 `AuditLog`，记录操作人与变更前后。**审核不影响登录**，只影响这份档案对外是否可见。

## 4. 密码

这块在 2026-08 才补齐，历史包袱值得知道。

**曾经**：微信注册的账号永远没有密码，唯一让密码有值的途径是拿手机号去登录 —— 系统会把你输入的密码直接写进去并放行。这同时也是账号接管漏洞（#144）：任何人拿一个微信用户的手机号发一次匿名请求就能接管账号。

**现在**：
- 无密码账号走手机号登录一律 **401 拒绝**，且**不写入密码**，返回引导文案指向设密码入口。
- 正规途径是 `PUT /auth/password`（`AuthService.setPassword`），要求一个**新鲜的微信 `phoneCode`**，服务端换取手机号并**校验与当前登录用户的 `phone` 一致**才写入。不校验旧密码 —— phoneCode 本身即身份证明。
- 明确**拒绝** `encryptedData` / `iv` 回退路径（依赖时效更长的 `session_key`，强度不足）。
- `login/phone` 有独立限流：**每 IP 5 次/分钟**、**每手机号 5 次/5 分钟**（`PhoneLoginThrottlerGuard`）。

入口在「我的 → 账户管理 → 更新密码」，**仅小程序可用**（H5 拿不到 `phoneCode`，按设计隐藏）。

## 5. 管理员

完全独立的一条线，与球员/球队身份无关。

只能由**现任管理员**在后台「用户管理 → 用户详情 → 身份管理 → 授予管理员」操作（`AdminService.grantRole`，整个 admin 控制器挂 `@Roles('admin')`）。写入 `UserRole` 时记录 `grantedBy`，并留审计日志。

两个要点：

- **授予后对方必须重新登录才生效** —— 身份编在 JWT 里，服务端不回查数据库。
- **不能撤销/注销最后一名管理员** —— 在事务内计数拦截，并发也拦得住。

> ⚠️ 后台管理页只能用**手机号 + 密码**登录。给微信用户授予管理员后，对方需要先自己去设置密码（见上一节），否则进不去。

## 6. 注销

用户自助，入口在「我的 → 账户管理 → 注销账户」，独立页面 + 影响清单 + 勾选确认 + 二次 Dialog。

**立即硬删除，不设冷静期。** 决策理由：语义干净（个人信息真的删除，符合隐私政策承诺），冷静期需要引入定时任务。代价是误删不可恢复，靠界面三道确认兜底。

数据处理：

| 数据 | 处理 |
|---|---|
| 个人信息（`phone` / `openid` / `unionid` / 加密的 `idNumber` / `nickname` / `avatarUrl`） | 随 `User` 行硬删除 |
| 档案、收藏、投递、球队身份、赛事搜集 | 级联或事务内显式删除 |
| `Application` / `TeamMember` / `Job` | **外键是 `ON DELETE RESTRICT`**，必须在事务内按序显式删除，不能依赖级联 |
| 已上传文件 | 提交后 unlink `UPLOAD_DIR` 下的实体文件；`ImageBackup` 级联。共享的 `ad_banner` 文件排除 |
| `AuditLog.operator` | `SET NULL`（迁移 `20260823235002`），保留审计链；PII 快照做脱敏 |
| 聊天 | 删除本人的 `ConversationState`；**`Message` 保留**，使对方会话历史完整，仅解除关联。此行为在确认页明确告知用户 |

注销后同一个微信可以重新登录，会建成全新账号。

## 停用账号（`isActive = false`）

停用是完整可用的，不是死件。后台「用户管理 → 用户详情 → 编辑用户」有「启用」开关（`admin/src/pages/users/[id].tsx` 的 `ProFormSwitch name="isActive"`），`EditUserDto` 支持该字段，`AdminService.editUser` 会写库并记审计日志；重新打开开关即恢复。

三处都会拦截被停用账号：

- **登录签发** —— `AuthService.loginByPhone` / `loginByWechat`（#149 补上），签发 token 前检查 `isActive`，为 `false` 时返回 `403 账号已被停用，请联系客服`，不签发 token。微信侧的检查放在 `resolveWechatUser` 的事务内、任何写库动作之前，因此被停用账号既不会被当成合并目标，被拒的登录也不会改动任何账号身份。
- **token 使用** —— `JwtStrategy.validate` 每次请求回查 `isActive`，为 `false` 时 401。
- **聊天连接** —— `ChatGateway` 在 WebSocket 握手时检查；此外 `checkClients()` 每 30 秒回查一次 `isActive`，对已停用的用户直接 `terminate()` 掉现存连接。

已签发的旧 token 因 `JwtStrategy` 每次请求回查，在下一次 HTTP 请求即失效，无需额外做会话吊销。停用前就已建立的 WebSocket 连接不会立刻断开，但最多在一个 30 秒心跳周期内被服务端踢掉，同样不需要额外的会话吊销机制。

> 历史提示：#149 之前只有 token 使用侧和聊天侧检查 `isActive`，登录签发侧不查，导致被停用账号仍能 `login/phone` 拿到 `201 + 有效 token`，随后每个受保护请求 401，表现为「登录成功却被反复弹回登录页」。现已在两个登录入口签发前补齐检查。

## 已知空缺

**注销无冷静期**，误删不可恢复，也无法由管理员代为恢复。

**改密不使旧 token 失效。** JWT 无状态、不回查数据库，改完密码其它设备上的会话继续有效。已知并接受。

## 相关代码

| 位置 | 职责 |
|---|---|
| `server/src/modules/auth/auth.service.ts` | 登录、身份切换、设置密码、注销、停用拦截 |
| `server/src/modules/auth/jwt.strategy.ts` | 每次请求回查 `isActive`，停用即 401 |
| `server/src/modules/chat/chat.gateway.ts` | WebSocket 握手回查 `isActive`，并每 30 秒心跳复查、踢掉已停用连接 |
| `server/src/modules/auth/guards/phone-login-throttler.guard.ts` | 手机号登录限流 |
| `server/src/common/guards/roles.guard.ts` | 按身份集合鉴权 |
| `server/src/modules/admin/admin.service.ts` | 审核流转、授予/撤销管理员、写入 `isActive` 停用/恢复 |
| `server/src/modules/player/player.service.ts`、`team.service.ts` | 建档时授予身份 |
| `app/src/stores/auth.ts` | 前端登录态与身份 |
| `app/src/utils/guestGuard.ts` | 游客拦截 |
| `app/src/pages/profile/account/` | 更新密码、注销账户 |

相关 issue：#144（账号接管）、#145（设置密码）、#146（账户管理 section + 注销）、#125（手机号重复账号）、#149（停用账号登录拦截）。
