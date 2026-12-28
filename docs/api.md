# TiFo API surface

## Overview

The app expects every API response to follow `{ code, message, data }`. This envelope is produced by `server/src/common/interceptors/response.interceptor.ts` and consumed by `app/src/utils/request.ts`.

## Authentication model

Player/team owner profile responses expose only review progress: internal takedown (3) becomes rejected (2), or pending (0) after resubmission, with `rejectReason` retained and `takedownReviewPending` omitted. Admin responses retain status 3 and the resubmission flag; `auditStatus=0` admin filters and pending counts include taken-down resubmissions. Public visibility continues to exclude every status-3 record. Legacy `report_reject` audit requests now execute ordinary rejection (2); reject/takedown reasons must be nonblank.

- Auth is JWT-based.
- The server enables `JwtAuthGuard` globally and uses `@Public()` only for selected anonymous routes.
- The app includes `Authorization: Bearer <token>` only when `authStore` has a token.
- A 401 response triggers `clearAuth()` and `Taro.reLaunch({ url: '/pages/profile/profile' })` in `app/src/utils/request.ts`.

## App-facing endpoint groups

Player discovery `GET /players` accepts independent `hukouRegions` and `residenceRegions`, each a JSON-encoded array of `{province: string, city?: string}` pairs. Pairs within each group match with OR; the groups match with AND, combined with other filters before ranking/pagination. Provinces without cities and municipalities match province-wide. Empty/omitted groups mean nationwide. Supplying either new array overrides all legacy regional parameters. If neither is supplied, `regions` plus `regionType=hukou|residence` (default hukou), then legacy province/city/district, remain supported. Invalid JSON or entries return 400. Example: `hukouRegions=[{"province":"上海市"}]&residenceRegions=[{"province":"浙江省","city":"杭州市"}]` (URL encode when sending).

Residence region matching uses structured province/city fields first. When both are null, legacy `residenceLocation` beginning with the selected province/city (directly joined or separated by one space) is also eligible; a province-only selection matches its text prefix. This compatibility applies to new and legacy region parameters without rewriting profile data.

### Auth

- `POST /auth/login/wechat` -- exchange `{ code, phoneCode }` for a WeChat identity, verified phone number, JWT, and user summary. Deprecated `encryptedData` / `iv` fields remain optional for one client-release compatibility window.
- `POST /auth/login/phone` -- phone/password login. Body: `{ phone: string, password: string }`. Returns token, identity metadata and roles.
- `GET /auth/profile` -- fetch current user profile
- `PUT /auth/user-type` -- set player/team/admin role selection
- `PUT /auth/profile` -- update nickname and avatar metadata
- V verification lives independently on `PlayerProfile.isVerified` and `TeamProfile.isVerified`; login and `GET /auth/profile` do not return account verification. Player V is granted only by successful self-service identity verification. Admins can update team V with `PUT /admin/users/:id/verifications/team` and `{ isVerified: boolean }`.

### Public browse

- `GET /players` -- player browse excluding taken-down records with keyword, region, and multi-value filters
- `GET /players/:id` -- player detail, with owner exceptions for taken-down records
- `GET /teams` -- team browse excluding taken-down records with region and registration filters
- `GET /teams/:id` -- team detail, with owner exceptions for taken-down records
- Team create/update accept optional `trophyWallUrls` (string array, maximum three). Omission preserves existing pictures on update; `[]` clears the wall. Team responses include this field.
- Player/team responses and player lookup expose profile-level `isVerified`; nested avatar users do not. Chat counterpart metadata keeps a contextual `isVerified` calculated from the displayed player/team identity. Only literal `true` displays an avatar V badge.

### Player identity verification

- `GET /players/me/identity-verification` -- returns the current player's verification status, prefill values before verification, and the remaining daily attempt count.
- `POST /players/me/identity-verification` -- accepts `{ realName, idNumber, consent: true }`, calls Tencent Cloud `IdCardVerification`, and on success locks the identity fields and grants the player V.
- Concurrent submissions for the same player return `409`; the server releases a stale in-progress marker after two minutes.
- Verified owner responses expose only a masked ID number. Public player responses never expose identity-verification timestamps, request IDs, counters, or ID numbers.
- Team create/update payloads expose optional `competitionLocationProvince`, `competitionLocationCity`, and `competitionName` fields; legacy competition fields remain compatible but are no longer used by the app.
- `PUT /teams/me/partial` saves or creates the current owner's team using existing form fields (team name required), returning approved teams to pending on save. Other existing moderation states are preserved. Legacy team create/update calls still submit automatically.
- `POST /teams/me/submit` validates the team name and submits review; `POST /teams/me/cancel-review` mirrors player cancellation and rejects approved profiles. Both return no profile data and use conditional state updates. Hidden teams remain hidden through save, submit and cancellation, with the owner-facing rejected/pending projection unchanged.
- `GET /matches` -- match browse with competition, status, city, date-range, and keyword filters
- `GET /teams`、`GET /teams/by-user/:userId`、球员所属球队和公开球队成员列表仅展示已审核通过的球队。`GET /teams/:id` 允许本人查看未通过的资料，成员管理权限不变。
- `GET /jobs`、`POST /jobs/search` 和 `GET /jobs/:id` 仅公开审核通过球队的关联职位。原职位审核及经纪职位规则不变。
- `GET /jobs` 和 `GET /discovery/teams-agents` 支持 `regions`。参数为省份及可选城市组成的 JSON 数组，例如 `[{"province":"广东省"},{"province":"浙江省","city":"杭州市"}]`。命中任一地区即可，直辖市按全市匹配。空数组表示全国，省略时仍接受原有的 `province`、`city` 参数。使用 `regions` 时，球队和经纪的资料与职位均按覆盖范围匹配。城市筛选也命中同省全省和全国的记录。旧参数仍按地点精确匹配。
- 新版客户端使用 `POST /jobs/search` 和 `POST /discovery/teams-agents/search` 以 JSON 请求体提交筛选与分页参数，支持大量地区和职位的 `positionIds` 数组。两个搜索接口复用对应 GET 接口的筛选与返回格式。
- `GET /ad-banners` -- enabled home banners within their time window
- `GET /team-members/by-player/:playerId`, `GET /team-members/by-team/:teamId` -- public team-membership reads
- `GET /dict/*` -- reference data for positions, competitions, and related dictionaries

### 经纪资料

- `GET /agents` 和 `GET /agents/:id` 仅返回审核通过的经纪。列表支持名称关键词、省市、注册主体和分页。
- `GET /discovery/teams-agents` 供发现页公开浏览。支持 `keyword`、`province`、`city`、`registrationTypes`（球队）和 `agentSubjectTypes`（经纪）。选中的注册主体按任一匹配。球队和经纪均仅显示审核通过的资料。`POST /discovery/teams-agents/search` 使用同一规则。
- 列表先展示球队，再展示经纪公司、个人经纪。每类按 V 认证、北京时间当天活跃、资料评分高于 70 的命中数分为 3、2、1 项三档，0 项再按过去 72 小时是否活跃分档。每档按资料创建时间和 ID 倒序，球队排序与 `GET /teams` 一致。默认每页 20 条，返回 `{ items: [{ type, profile }], nextCursor }`。下一页原样传回 `nextCursor`，值为 `null` 时已到末页。旧时间游标和 `v2` 游标可继续原顺序，重新加载时使用新顺序。
- 分页共用首屏的活跃时间基准。浏览中资料升降档时，刷新会按当前状态重排。
- `GET /agents/me` 读取本人资料，`POST /agents/me/submit` 保存并提交审核，首次提交会创建经纪角色（`agent`，`userType=3`）。`POST /agents/me/cancel-review` 取消审核。
- 公司证明使用 `POST /files/upload`，用途为 `agent_company_proof`。上传返回文件 ID，`GET /files/agent-proofs/:id` 只允许本人和管理员读取图片。
- `GET /admin/agents`、`GET /admin/agents/:id` 和 `POST /admin/agents/:id/audit` 用于后台审核。审核请求附带详情的 `updatedAt` 防止审批过期版本。
- `PUT /admin/users/:id/verifications/agent` 使用 `{ isVerified: boolean }` 授予或撤销经纪 V，并写入独立审计记录。该操作保留审核状态和资料版本。公开经纪卡片和详情包含 `isVerified`。
- 经纪评分按名称 10、相册 20、基础信息 10、所在地 10、注册主体 10、简介 20、资源 10、二维码 10 计算。个人基础信息为国籍和性别各 5 分，公司为成立年份 10 分。提交时由服务端重算。

已支持经纪的客户端使用 `X-TiFo-Agent: 1` 获取经纪角色、职位和会话。WebSocket 使用 `agent=1` 接收经纪会话事件。未发送标记的客户端继续使用其可识别的角色与职位。

### Jobs (招聘)

- `GET /jobs/mine/list` and `GET /jobs/mine/:id` -- jobs managed by the current team or agent identity
- `POST /jobs` -- create a job posting. The server binds agent postings to the authenticated, approved agent. Public agent postings also require job approval and an open deadline.
- 球队和经纪的资料与职位使用 `locationProvince`、`locationCity` 保存区域。全国的省字段为 `全国`，全省和直辖市全市的省字段为对应省级行政区名称。选择以上范围时将城市字段显式写为空字符串。没有省市数据的旧记录仍表示未填写。
- `PUT /jobs/:id` -- edit a job posting
- `POST /jobs/:id/close` -- close an open posting
- `DELETE /jobs/:id` -- delete a job posting

### Applications (投递)

- `POST /applications` -- apply to a team job or submit a profile directly to a team
- Agent job applications go through `POST /chat/v2/messages` with `targetRole=agent`, a resume attachment containing `jobId`, and a client `submissionId` for retries. The message and application commit together.
- `GET /applications/mine` -- the current user's submissions (我的 → 投递)
- `GET /applications/by-job/:jobId` -- applicants for a job (job owner)
- `DELETE /applications/:id` -- withdraw an application

### Favorites (收藏)

- `GET /favorites/mine` -- the current user's favorites
- `POST /favorites` -- favorite a target
- `GET /favorites/:targetType/:targetId` -- check favorite state for a target
- `DELETE /favorites/:targetType/:targetId` -- remove a favorite

### Profile views (谁看过我)

- `POST /profile-views` -- record a profile view (24h dedup), fired on detail page load
- `GET /profile-views/mine` -- aggregated "谁看过我" list
- `DELETE /profile-views/mine` -- clear the viewer list
- `GET /profile-views/unread-count` -- unread viewer badge count
- `GET /profile-views/settings`, `PUT /profile-views/settings` -- view-tracking preferences

### Team members (队伍成员)

- `POST /team-members/invite`, `POST /team-members/request` -- team invites a player / player requests to join
- `GET /team-members/mine`, `GET /team-members/requests/mine`, `GET /team-members/invitations/mine` -- membership, requests, and invitations for the current user
- `GET /team-members/notifications/count` -- pending notification count
- `PUT /team-members/:id/approve`, `PUT /team-members/:id/respond`, `PUT /team-members/:id/role` -- approve a request, respond to an invite, change a member role
- `DELETE /team-members/:id/leave`, `DELETE /team-members/:id/remove` -- leave a team / remove a member

### Ad banners

- `POST /ad-banners/:id/click` -- record a banner click-through

### 拉新活动

- `GET /referrals/tasks?page=1` 的 `invitees` 仅包含当前账号直接邀请注册的好友，按邀请记录编号从小到大每页 10 人，`page`、`pages` 为当前页和总页数。每项包含邀请顺序号 `number`、显示名 `nickname`、头像 `avatarUrl`、账号不可用标志 `unavailable`、是否已达标 `qualified`、是否建队 `teamCreated`、是否本人发布球队职位 `jobPublished` 和审核状态 `review`（`none`、`pending`、`rejected`、`approved`）。已达标好友保留全部完成状态。分页不影响全量统计和奖励上限。
- 好友显示名和头像优先使用账号昵称和头像，缺失时分别使用未下架球队的名称和队徽。无可用资料或账号不可用时对应字段返回 `null`，不使用手机号或球员实名补位。

- `GET /referrals/tasks` 返回直接邀请注册人数 `invitedCount`、累计达标人数 `qualifiedCount`、已领份数 `claimedCount`、可领份数 `claimableCount` 和上限 `rewardLimit`（10）。`rewards` 按领取序号 `sequence` 递增排列，每项包括领取时间 `claimedAt`、专属链接 `rewardUrl` 和备注 `rewardNote`。
- 受邀人账号有效、已创建球队且亲自发布过审核通过、在招且未删除的球队职位即记一次达标。首次达标后关闭或删除职位不回退。受邀人注销后解除账号关联，保留邀请人数和历史达标计数。迁移按当时满足条件的邀请回填。邀请人球员或球队资料任一评分达到 70 分后，可领取达标人数与 10 的较小值减去已领份数，最低为 0。旧版已领计入上限，无链接的历史记录仍可补领第一份。
- `POST /referrals/rewards/claim` 无需传数量。服务端在事务内按可领份数分配不同链接，返回更新后的进度与全部奖励，`grantedCount` 为本次实际发放数。库存不足先发已有部分，缺货返回 400，剩余资格保留。已领完重复请求返回 0 份。
- 旧版 `GET /referrals/tasks` 的三项任务、`completedCount`、`total`、`canClaim` 和单条奖励字段仅供老客户端使用。`POST /referrals/reward` 只发第一份，重复请求返回原链接。
- `GET /admin/referral-rewards`、`POST /admin/referral-rewards/batch`、`DELETE /admin/referral-rewards/:id`（仅管理员）：分页查询奖励链接库存与发货情况（含领取用户信息）、批量校验去重导入链接、删除未发放链接（已发放不可删除）。
- 手机号和微信登录接受可选的 `referrerId`。服务端仅在创建新账号的事务内记录邀请归属，已注册账号登录时保持原有归属。活动进度和领取接口需要登录。

### Protected profile and workflow routes

- `GET /players/me`, `POST /players`, `PUT /players/me`, `PUT /players/me/partial`. After real-name verification, the full-update request may omit `realName` and `idNumber`; the server keeps their verified values and still requires the other full-profile fields.
- `GET /players/draft`, `PUT /players/draft`, `DELETE /players/draft`, `POST /players/me/submit`
- `POST /players/me/submit` validates required profile information without requiring an ID number or successful real-name verification; it updates only the audit status, not the player's V badge.
- `GET /teams/me`, `POST /teams`, `PUT /teams/me`
- `GET /chat/conversations`, `GET /chat/messages`, `POST /chat/messages`, `POST /chat/read`
- Role chat uses `/chat/v2/conversations?scope=role|legacy`, `/chat/v2/messages` (GET/POST), and `/chat/v2/read`. Reads take either `conversationId` or `targetId` + `targetRole`; replies include resolved id, `selfRole`, `isLegacy` and fixed-role counterpart. Sends require target role and derive sender role from the JWT. History is read-only and does not count toward unread totals.
- Old routes only see null-role messages during rollout; `CHAT_ROLE_ISOLATION_ENABLED=true` rejects them with 426. V2 sockets append `protocol=2`; old sockets close with 4006 after cutover.
- WebSocket `/ws/chat?token=<jwt>&protocol=2` — role-scoped `message` delivery and `read` receipts; messages carry both roles and nullable `readAt` in Unix milliseconds
- `POST /files/upload`
- `/admin/*` review, moderation, and management routes

### Admin management routes

- `GET /admin/dashboard/stats` — platform statistics (user/player/team counts, pending reviews, today's signups)
- `GET /admin/users` — paginated user list with phone/nickname/userType search
- `GET /admin/users/:id` — user detail with associated profiles
- `PUT /admin/users/:id` — edit user (nickname, role, status) with audit log
- `GET /admin/files` — paginated file record list
- `GET /admin/audit-logs` — paginated audit log list

### Admin content CRUD routes

- `POST /admin/matches` — create match
- `PUT /admin/matches/:id` — edit match (with audit log)
- `DELETE /admin/matches/:id` — delete match (with audit log)
- `GET /admin/jobs`, `GET /admin/jobs/:id` — job list and detail
- `POST /admin/jobs`, `PUT /admin/jobs/:id`, `DELETE /admin/jobs/:id` — job CRUD (with audit log)
- `POST /admin/jobs/:id/audit` — approve/reject a job posting
- `GET /admin/applications` — application (投递) list
- `GET /admin/ad-banners`, `GET /admin/ad-banners/:id` — ad-banner list and detail
- `POST /admin/ad-banners`, `PUT /admin/ad-banners/:id`, `DELETE /admin/ad-banners/:id` — ad-banner CRUD
- `POST /admin/dict/:type` — create dictionary entry (type: position, tacticalRole, competition, roleCategory)
- `PUT /admin/dict/:type/:id` — edit dictionary entry
- `DELETE /admin/dict/:type/:id` — delete dictionary entry

## Client service mapping

| App service file | Main route group |
|------------------|------------------|
| `app/src/services/auth.service.ts` | `/auth/*` |
| `app/src/services/player.service.ts` | `/players*` |
| `app/src/services/team.service.ts` | `/teams*` |
| `app/src/services/team-member.service.ts` | `/team-members/*` |
| `app/src/services/match.service.ts` | `/matches` |
| `app/src/services/job.service.ts` | `/jobs*` |
| `app/src/services/application.service.ts` | `/applications/*` |
| `app/src/services/favorite.service.ts` | `/favorites/*` |
| `app/src/services/profile-view.service.ts` | `/profile-views/*` |
| `app/src/services/ad-banner.service.ts` | `/ad-banners*` |
| `app/src/services/chat.service.ts` | `/chat/*` |
| `app/src/services/card.service.ts` | `/card-templates*` |
| `app/src/services/file.service.ts` | `/files/*` |
| `app/src/services/admin.service.ts` | `/admin/*` |
| `app/src/services/dict.service.ts` | `/dict/*` |
| `admin/src/services/auth.ts` | `/auth/*` (admin login) |
| `admin/src/services/admin.ts` | `/admin/*` (audit) |
| `admin/src/services/user.ts` | `/admin/users*` |
| `admin/src/services/dashboard.ts` | `/admin/dashboard/*` |
| `admin/src/services/match.ts` | `/admin/matches*` |
| `admin/src/services/job.ts` | `/admin/jobs*` |
| `admin/src/services/application.ts` | `/admin/applications*` |
| `admin/src/services/ad-banner.ts` | `/admin/ad-banners*` |
| `admin/src/services/dict.ts` | `/admin/dict*` |
| `admin/src/services/file.ts` | `/admin/files*` |

## Validation and error handling

- DTO validation runs through `server/src/common/pipes/validation.pipe`.
- HTTP exceptions are normalized by `server/src/common/filters/http-exception.filter.ts`.
- The app treats `code !== 0` as an error even when the HTTP status is 2xx.

## Related docs

- `architecture.md` for system boundaries
- `data-model.md` for model and DTO relationships
- `../server/docs/architecture.md` for backend-specific controller and module structure

## 高光履历分项

球员创建、更新（含 partial）和后台编辑的 `proHighlights`、`amateurHighlights`、`campusHighlights` 均为 `string[]`，响应类型相同。省略字段保持不变，`[]` 清空；空白项忽略，不兼容旧文本输入。

## Discovery ranking and activity

- POST /auth/activity is authenticated, takes no caller-controlled user ID or timestamp, and records server-time activity for the current account. Successful login records activity as well.
- Profile responses add read-only profileScore; activity timestamps are not added to public user metadata. Player display and sorting share the server calculator.
- GET /players and GET /teams apply 3/2/1 matching-condition tiers (V, Beijing-today activity, score strictly >70), then zero-condition recent/nonrecent tiers (rolling 72h). Each tier uses createdAt DESC, id DESC. Search/filter/takedown rules and the page envelope are preserved.

## 服务号资料审核提醒

以下路径统一使用 `/api/v1`。用户接口使用 Bearer 登录态，返回 `available` 可用性、`enabled` 账号意愿、`verified` 是否已有 UnionID、`following` 是否匹配关注者及 `name` 服务号名称。只有账号允许发送且身份和关注关系仍然有效才推送。

| 请求 | 约定 |
| --- | --- |
| `GET /review-notifications` | 读取本人当前状态 |
| `PUT /review-notifications` | 开启传 `{ "enabled": true, "code": "小程序登录码" }`，关闭只传 `{ "enabled": false }` |
| `POST /review-notifications/refresh` | 传 `{}` 刷新关注状态，可提供新的 `code` 重新核验微信身份 |
| `GET /wechat/official/callback` | 微信签名验证后原样返回挑战明文 |
| `POST /wechat/official/callback` | 独立验签与 AES 解密，处理关注、取关、模板回执，成功返回纯文本 `success` |
| `GET /profile-reviews/current/:kind` | 查询本人球员、球队或经纪人的最近一轮审核 |
| `GET /profile-reviews/:id` | 按本人审核 ID 查看历史结果，非本人返回 404 |

[服务号配置和真机验收说明](weixin/review-notifications.md)
