# Profile pages

This module owns login, role selection, profile entry, and review submission entry points.

## Quick reference

- Entry point: `profile.tsx`
- Related UI files: `profile-header.tsx`, `role-switch-popup.tsx`, `nickname-dialog.tsx`
- Role config: `profile-grid-config.ts`
- Main dependencies: `auth.service.ts`, `player.service.ts`, `@/stores/auth`

## Documentation

- `architecture.md` -- guest/login flow, role-based grid selection, and player-review behavior

## Key concepts

- Guest and logged-in experiences are rendered from the same page.
- Role choice drives which grid sections and actions are visible.
- The player certification center contains separate player-profile review and Tencent-backed real-name verification entries, each with its own status.
- Basic profile editing does not collect or submit ID numbers. Profile review does not require real-name verification; the independent verification entry retains its identity-field locking rules.
- Player certification is one continuous form with five mounted sections, a fixed navigation bar that follows scrolling, and one fixed 保存并提交审核 button. Legacy section routes reuse this editor and start at the requested section. The profile and dictionaries load once per editing session so scrolling and returning from image selection preserve inputs; highlights use auto-expanding multiline inputs.
- The unified editor saves the whole profile before submitting review and opens the existing result page only after both requests succeed. Validation locates the first invalid section; request failures retain the form for retry.
- Player review submission and cancel review are also available from the profile surface. Its audit badge shows 提交审核 / 审核中 / 已认证 / 已驳回; the rejected badge opens the editor. Player and team editors show the rejection reason at the top only for rejected profiles with a non-empty reason.
- The submission page can show the owner-only result once the review is resolved.
- Team review uses the same status mapping as player review. 提交审核 / 审核中 / 已认证 / 已驳回 appears below 编辑球队, not beside the section heading. Pending status opens cancellation; rejected status opens editing; cancelled ordinary profiles show 提交审核 again. Failed profile loads do not invent an audit status.
- The 球员认证 and 编辑球队 entry icons show a persistent NutUI red dot while their status reads 已驳回, including owner-mapped takedowns. Viewing/editing does not clear it; the existing profile refresh removes it when the review status changes. Real-name verification and other notification counts are independent.
- 我的状态图 retains the ordinary grid styling and shows a first-visit red dot. Successful navigation to template selection persists `tifo_status_card_seen_<userId>` locally and clears only this dot. Roles share the account's flag; other accounts remain independent. Reopening/logging out does not clear the flag; clearing app storage or changing devices resets this local hint. Failed navigation does not mark it seen.
- 球员认证 also shows a setup dot until certification-form data has been saved. Role-creation name/gender and server defaults do not count; existing substantive saved fields are recognized, and successful editor saves persist `tifo_player_details_saved_<userId>` locally, including default-valued edits. Submission/approval is not required to clear this setup dot. The rejection dot still takes priority. 实名认证 shows its own dot until the owner's `identityVerifiedAt` exists; manual V grants do not clear it. Merely opening either page does not clear these dots; unread counters stay independent.
- The team form saves through `PUT /teams/me/partial`, then submits through `POST /teams/me/submit`, and only redirects to the existing result page after success. It blocks repeated clicks and retains the form after failures; retries update the saved profile instead of creating duplicates. `POST /teams/me/cancel-review` mirrors player cancellation.
- Login handlers are unified — `handleLoginSuccess` serves both H5 and WeChat Mini Program login forms.
- Grid config lookup uses a `GRID_BY_ROLE` record instead of if-else chaining.
- Switching identity refreshes the profile-view badge with the new session token and immediately clears the previous count; older notification requests cannot overwrite the new count. The visitor list and badge are scoped to the session's active identity by the API.

*Updated: 2026-09-11*

- 职业、业余、校园高光分别使用字符串数组，支持不限条数的独立增删；空白项提交时忽略，分类切换保留其他分类内容。

- 用户不看到下架状态：本人接口将内部下架转换为已驳回，原因显示在现有驳回提示中；显式重提后显示审核中，但审核通过前仍不公开。球员、球队均先保存再提交，保存本身不清除下架或开启重审；下架资料取消重审后恢复已驳回及原原因。管理员入口保留真实下架状态及待审核标记。

## 审核结果微信提醒

资料提交成功页和账户管理共用 ReviewReminderView。直接从「我的」提交时带 from=profile，保留原草稿。待审核时允许主动开启，已完成时按记录 ID 查看。职位不展示该设置。主动开启时若未关注，弹出服务号关注指引，可稍后再操作。服务号通知仅提示结果，审核详情在小程序内查看。
