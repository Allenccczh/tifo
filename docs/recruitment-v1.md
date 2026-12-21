# 球队招募 V1 本地验收

## 查看与复测

1. 微信开发者工具导入 latest/app，打开 FindTeam-Latest。编译目录为 dist，当前构建使用 local-mock。只用虚构资料。
2. 进入「发现」→「招募」。对比历史招募、普通业余队、黑龙江龙跃冰城和宿迁楚王。两份公告未说明人数及位置，应显示「未注明」。打开筛选，选择条件并重置，对比列表。
3. 进入宿迁详情，确认出生日期和属地是优先条件，试训免费，食宿自理 180 元/天，签约后的报销说明单独展示。截止日按北京时间计算，过期后检查截止提示。
4. 点击「＋ 发布招募」，填写标题、类型、地区、位置和人数，沿用平台内联系。预览后返回修改，再提交到本地。另试公开试训，核对时间、费用、报名材料及联系方式公开确认。
5. 从「我的招募」进入编辑，改标题并清空选填项，保存后重新编译查看。新增记录依赖微信本地缓存，清除缓存会丢失。模拟球队为杭州青岚。模拟记录不会同步到独立的管理后台。

## 代码结构与验证边界

- app 为 Taro 小程序。复用原职位页面和服务，发布表单分六组，预览与详情复用组件。shared 提供字段、条件与校验，local-recruitment 负责模拟数据。
- server 沿用 NestJS 的 jobs 接口和 Prisma 的 Job 模型，增加可空的 recruitment JSON，历史数据走原字段。迁移及回退说明在 server/prisma/migrations/20261222000000_job_recruitment，未执行迁移或数据库联调。
- admin 沿用原管理页面，调整招募文案和基础字段，完整发布表单在小程序端。
- 微信模拟器查看了列表、详情及筛选面板。新增、预览、编辑、筛选逻辑和重新读取通过本地自动化验证，尚未在模拟器手动走完整个提交过程。
- 相关小程序测试 150 项、服务端测试 148 项通过。服务端和后台类型检查通过。小程序全量检查仍有 131 条既有错误，涉及 Taro、组件和测试类型，本次未新增。微信小程序编译成功。
- 未实现需求中列为后续版本的 AI 识别、海报、在线投递、批量审核、智能匹配、敏感证件上传、支付和真实通知。

## 功能文件清单

- admin/src/layouts/AdminLayout.tsx
- admin/src/pages/content/ad-banners/[id].tsx
- admin/src/pages/content/applications/index.tsx
- admin/src/pages/content/jobs/[id].tsx
- admin/src/pages/content/jobs/index.tsx
- admin/src/types/job.ts
- admin/src/utils/constants.ts
- app/src/components/filter-panel/filter-panel.scss
- app/src/components/filter-panel/filter-panel.tsx
- app/src/components/job-card/job-card.scss
- app/src/components/job-card/job-card.tsx
- app/src/components/recruitment/details.tsx
- app/src/components/recruitment/style.scss
- app/src/pages/common/introduction/introduction-content.ts
- app/src/pages/common/referral/referral.tsx
- app/src/pages/home/home-filtering.spec.ts
- app/src/pages/home/home-filtering.ts
- app/src/pages/home/home.scss
- app/src/pages/home/home.tsx
- app/src/pages/home/hooks/useJobList.ts
- app/src/pages/home/job-detail/detail.config.ts
- app/src/pages/home/job-detail/detail.tsx
- app/src/pages/profile/applications/applications.tsx
- app/src/pages/profile/favorites/favorites.tsx
- app/src/pages/profile/profile-grid-config.ts
- app/src/pages/profile/profile.tsx
- app/src/pages/profile/review-result/review-result.tsx
- app/src/pages/profile/team/identities/identities.tsx
- app/src/pages/profile/team/job-applicants/job-applicants.tsx
- app/src/pages/profile/team/job-form/job-form.config.ts
- app/src/pages/profile/team/job-form/job-form.scss
- app/src/pages/profile/team/job-form/job-form.spec.tsx
- app/src/pages/profile/team/job-form/job-form.tsx
- app/src/pages/profile/team/job-result/job-result.config.ts
- app/src/pages/profile/team/job-result/job-result.tsx
- app/src/pages/profile/team/jobs/jobs.config.ts
- app/src/pages/profile/team/jobs/jobs.tsx
- app/src/services/job.service.spec.ts
- app/src/types/job.ts
- app/src/utils/local-recruitment.ts
- app/src/utils/local-request.ts
- app/src/utils/recruitment.spec.ts
- app/src/utils/recruitment.ts
- server/prisma/migrations/20261222000000_job_recruitment/README.md
- server/prisma/migrations/20261222000000_job_recruitment/migration.sql
- server/prisma/schema.prisma
- server/src/modules/admin/admin.service.ts
- server/src/modules/application/application.service.spec.ts
- server/src/modules/application/application.service.ts
- server/src/modules/chat/chat.service.ts
- server/src/modules/job/dto/create-job.dto.ts
- server/src/modules/job/dto/job-filter.dto.ts
- server/src/modules/job/job-publication.ts
- server/src/modules/job/job.service.spec.ts
- server/src/modules/job/job.service.ts
- server/src/modules/job/recruitment.spec.ts
- server/src/modules/job/recruitment.ts
- server/src/modules/profile-review/profile-review.service.ts
- shared/recruitment.d.ts
- shared/recruitment.js
