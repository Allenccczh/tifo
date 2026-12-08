# competition-suggestion module（赛事搜集 / #88 #90）

用户众包补全赛事名称，后台审核后并入 `competition` 字典，提升球员筛选粒度。

## Endpoints

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| `POST` | `/competition-suggestions` | 登录用户 | 提交赛事建议（trim + 长度校验 + 每日上限 `DAILY_SUBMIT_LIMIT=10` + 同名待审去重） |
| `GET`  | `/competition-suggestions/mine` | 登录用户 | 我的提交记录（含最终并入的 competition） |
| `GET`  | `/admin/competition-suggestions` | admin | 审核列表（`status` 默认 pending，分页），每行附 `similarCompetitions` / `hasExactMatch` 去重提示 |
| `POST` | `/admin/competition-suggestions/:id/approve` | admin | 通过：`mode=merge`（并入已有 `competitionId`）或 `mode=create`（新建 Competition，需 `type`+`level`，可选 `parentId`/`sortOrder`） |
| `POST` | `/admin/competition-suggestions/:id/reject` | admin | 驳回（可选 `reviewNote`） |

## 数据落地

`approve` 在一个事务内完成：新建/定位 `Competition` → 回填 `CompetitionSuggestion.{status,competitionId,reviewerId,reviewNote,reviewedAt}` → 写 `AuditLog`（`targetType` = `competition` / `competition-suggestion`）。

复用现有 `Competition` 字典作为落地表；其已有 `parentId` 树，本期审核新建时可选传 `parentId` 归入下级。

## 关联

- `admin` 模块另有 team free-text `customCompetition` 的 promote/merge 流程（#64），与本模块平行：本模块面向用户主动提交，前者面向已存球队字段。
