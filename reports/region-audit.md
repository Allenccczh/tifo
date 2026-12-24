# 找踢招募地区与版本核查

## 结论和复核依据

仓库根目录是 ~/Desktop/FindTeam/latest，主源码在 app/src，后端在 server/src。父目录的 app 是另一份无 Git 历史的项目。latest/app 内还有未提交过的独立 .git，所有 Git 操作均从 latest 根目录执行。根仓库跟踪 app/src 下 496 个文件。

根仓库 reflog 和 origin 均指向 https://github.com/Allenccczh/tifo.git 。克隆点及共同祖先为 3ceb641（2026-12-21 11:47:43 +0800，2.0.6）。仅能确认当前 origin，未提供第二个仓库地址用于独立核对。修复前 feature/yudong 为 03383c3（12-24 14:19:31 +0800），已保留 backup/region-03383c3。fetch 后 origin/main 为 aa54bae（12-24 15:16:29 +0800，2.0.10）。git rev-list --left-right --count 03383c3...aa54bae 为 18 和 12。两侧相对共同祖先分别改变 138 和 54 个文件。没有合并。

## 功能差异

- 原功能。6c67eaa 支持招募范围，66514df 在球队、经纪和职位统一 CoveragePicker，内部为 PlayerRegionFilter 单选。主分支仍使用。球员编辑 LocationPicker 的微信分支使用 NativeRegionPicker，发现页 FilterPanel 使用多选。保留这些差异。
- 主动调整。个人分支增加本机模拟、官方助手与未读计数、关注和联系、轮播、招募卡片、筛选、预览、试训和 AI 导入。检查了详情中的发布方跳转、收藏、联系及返回列表，仍有入口。岗位管理的编辑、完结、删除仍在。
- 已确认回退。git show 0d0d0e2 -- app/src/pages/profile/team/job-form/job-form.tsx 可见删除 CoveragePicker 并新增原生 region。共享校验要求非空城市，列表和详情直接拼接导致全省全市语义丢失，模拟筛选遗漏上级范围。仅修复招募所在地相关路径。试训场地和本地资格仍按原业务选择。
- 需要关注。普通主分支与本地都修改轮播、分享、请求、详情等文件，同文件修改不等于冲突。两边的轮播分页位置和客服入口实现不同。未确认第二处独立的意外回退，静态审查及单测无法排除全部交互差异。
- 未同步。主线新增客服与关注入口、拉新二维码和分享封面、轮播居中分页、版本动态路由及 Nginx 配置、匿名访问与冷启动等。技术人员应先审查 70a21e3 与 5f657c2，不要整包覆盖。

## 地区和发布接口

沿用 locationProvince 和 locationCity 中文字符串。全国为 ["全国",""]，全省为 ["广东省",""]，全市为 ["广东省","广州市"]，直辖市为 ["北京市",""] 等。空字符串用于编辑时明确清除旧城市。历史 recruitment.district 在未重选时保留。发现页查询使用 regions 数组，省级省略 city，空数组不限。城市结果应包含全国和同省全省记录。AI 仅按明确原文填入，试训地点不能替代球队地区。

本地复现使用 aa54bae 的 CreateJobDto、与主线一致的 ValidationPipe 和合成数据，未发送服务器请求。定向招募、位置不限、若干人、广东全省、deadline 为 null、status 为 published，含 recruitment.anyPosition、several 和 methods。返回 400 的校验项如下。

- property recruitment should not exist
- positions should not be empty
- headcount must not be less than 1

改为广州市、positions=[1]、headcount=2、deadline=2028-03-04 后仍拒绝 recruitment。本地 DTO 两组通过。主线异常过滤器只返回首条。主线人数 1–20，说明与要求各限 500 字。新版明确人数 1–255，说明与要求各限 1000 字，另有有条件的 0 和空数组。招募方式、长期标志等位于 recruitment。未取得原请求的 Network Payload、Response 或服务端部署版本，不能认定复现就是截图原请求。请仅核对脱敏字段和响应 message，勿共享请求头或个人资料。

后端交付需评审 server/prisma/migrations/20261222000000_job_recruitment、Prisma 模型、创建和更新 DTO、共享校验、职位服务及列表与筛选。保留旧数据并核对数据库长度限制。待授权部署后联调创建、编辑清空城市、旧记录、列表详情与筛选。本次无部署，无真实发布。

## 验证

修改前 Direct 与 app/weapp-test/dist 除项目配置外一致，故旧表单回退存在于源码。另有父目录 app/dist 和 latest/app/dist，均未使用。测试构建后更新 28 个文件，689 个非配置文件 SHA-256 逐一相同，保留 Direct 项目配置。job-form.js SHA-256 为 7bd87959c06b5077a2e6e1dead9ff4b32ab842fc44c8cf116455e9ed131213b2。lsof 显示微信进程 45726 打开 Direct、45745 工作目录为 Direct。CLI 服务端口关闭，未能确认模拟器内存热更新。

前端 79 套 622 项通过，服务端招募 11 项通过，425 个 JS 通过语法检查。tsc --noEmit 共 131 条错误，与 03383c3 使用同样依赖和生成版本信息对照一致。未调用付费模型。

## 双方均改动的文件
- admin/src/pages/content/ad-banners/[id].tsx
- app/config/index.ts
- app/src/app.tsx
- app/src/components/home-banner/home-banner.scss
- app/src/components/home-banner/home-banner.spec.tsx
- app/src/components/home-banner/home-banner.tsx
- app/src/pages/common/referral/referral.tsx
- app/src/pages/home/home.tsx
- app/src/pages/home/job-detail/detail.tsx
- app/src/pages/profile/profile.tsx
- app/src/utils/chat-socket.ts
- app/src/utils/request.ts

## 共同祖先至 03383c3 的提交和文件差异
- 03383c3 2026-12-24 14:19:31 +0800 Offer simulator-only macOS file selection for local recruitment OCR
- b8919cd 2026-12-24 14:10:53 +0800 Use native WeChat loopback transport and distinguish recruitment import failures
- 5975e8d 2026-12-24 13:45:49 +0800 接入 DeepSeek Flash 非思考与图像识别，复用表单校验并保留本机供应商切换
- 1929a43 2026-12-24 09:34:17 +0800 缩短招募模型输出，记录脱敏状态和智谱限流错误码
- e85d0ea 2026-12-24 09:26:26 +0800 延长智谱识别等待时间并区分连接与超时错误
- e24cd82 2026-12-24 09:05:55 +0800 本机识别仅使用智谱 GLM-4.7-Flash，独立保存密钥与计数
- 2c434d7 2026-12-23 23:37:32 +0800 本机识别区分模型鉴权与网络错误，释放空闲连接
- c8aa155 2026-12-23 22:35:28 +0800 在招募测试表单增加可切换的大模型识别和 Mac 本机受限调用服务
- 0f36a9b 2026-12-23 20:39:02 +0800 新增招募公告辅助填写、本机 OCR 和测试服识别接口，兼容历史招募方式
- e1709d0 2026-12-23 19:47:43 +0800 更新个人分支协作约定，保留原开发分支
- 7acf8b2 2026-12-23 19:37:58 +0800 个人开发恢复点：保存测试服配置、关注与联系、轮播及本地私信改动
- f58533e 2026-12-22 19:38:46 +0800 收紧发现页分类栏间距，在轮播图右下角同步显示分页圆点
- 2e9a57f 2026-12-22 13:20:03 +0800 实现本地角色切换与球队档案模拟接口
- 2b2c194 2026-12-22 13:19:57 +0800 补齐本地球队身份切换和档案，处理空球队响应
- 0d0d0e2 2026-12-21 23:54:08 +0800 升级球队招募表单、详情、筛选与本地模拟，兼容历史记录
- fac378e 2026-12-21 19:35:29 +0800 新增找踢官方助手、本机分群通知后台与模拟收件箱
- 0283d9d 2026-12-21 13:31:37 +0800 支持球队列表的多级搜索路径并验证请求
- ece52fb 2026-12-21 13:31:02 +0800 为新版小程序提供本地离线模拟数据及测试
- M	.gitignore
- M	AGENTS.md
- A	admin/official/admin.js
- A	admin/official/index.html
- A	admin/official/style.css
- M	admin/src/layouts/AdminLayout.tsx
- M	admin/src/pages/content/ad-banners/[id].tsx
- M	admin/src/pages/content/applications/index.tsx
- M	admin/src/pages/content/jobs/[id].tsx
- M	admin/src/pages/content/jobs/index.tsx
- M	admin/src/router/routes.tsx
- M	admin/src/types/job.ts
- M	admin/src/utils/constants.ts
- M	app/config/index.ts
- M	app/project.config.json
- M	app/src/app.config.ts
- M	app/src/app.tsx
- A	app/src/assets/contact-banner.jpg
- M	app/src/components/app-tabbar/app-tabbar.tsx
- M	app/src/components/filter-panel/filter-panel.scss
- M	app/src/components/filter-panel/filter-panel.tsx
- M	app/src/components/home-banner/home-banner.scss
- M	app/src/components/home-banner/home-banner.spec.tsx
- M	app/src/components/home-banner/home-banner.tsx
- M	app/src/components/job-card/job-card.scss
- M	app/src/components/job-card/job-card.tsx
- A	app/src/components/recruitment/details.tsx
- A	app/src/components/recruitment/style.scss
- M	app/src/pages/chat/list/list.scss
- M	app/src/pages/chat/list/list.tsx
- A	app/src/pages/common/contact/assets/assistant.webp
- A	app/src/pages/common/contact/assets/douyin.png
- A	app/src/pages/common/contact/assets/hero.jpg
- A	app/src/pages/common/contact/assets/official.png
- A	app/src/pages/common/contact/assets/red.png
- A	app/src/pages/common/contact/assets/service.webp
- A	app/src/pages/common/contact/assets/subscription.webp
- A	app/src/pages/common/contact/assets/wx.png
- A	app/src/pages/common/contact/contacts.json
- A	app/src/pages/common/contact/index.config.ts
- A	app/src/pages/common/contact/index.scss
- A	app/src/pages/common/contact/index.spec.tsx
- A	app/src/pages/common/contact/index.tsx
- M	app/src/pages/common/introduction/introduction-content.ts
- A	app/src/pages/common/official/official.config.ts
- A	app/src/pages/common/official/official.scss
- A	app/src/pages/common/official/official.tsx
- M	app/src/pages/common/referral/referral.tsx
- M	app/src/pages/home/home-filtering.spec.ts
- M	app/src/pages/home/home-filtering.ts
- M	app/src/pages/home/home.scss
- M	app/src/pages/home/home.tsx
- M	app/src/pages/home/hooks/useJobList.ts
- M	app/src/pages/home/job-detail/detail.config.ts
- M	app/src/pages/home/job-detail/detail.tsx
- M	app/src/pages/profile/applications/applications.tsx
- M	app/src/pages/profile/favorites/favorites.tsx
- M	app/src/pages/profile/profile-grid-config.ts
- M	app/src/pages/profile/profile.tsx
- M	app/src/pages/profile/review-result/review-result.tsx
- M	app/src/pages/profile/team/form/form.tsx
- M	app/src/pages/profile/team/identities/identities.tsx
- M	app/src/pages/profile/team/job-applicants/job-applicants.tsx
- M	app/src/pages/profile/team/job-form/job-form.config.ts
- M	app/src/pages/profile/team/job-form/job-form.scss
- A	app/src/pages/profile/team/job-form/job-form.spec.tsx
- M	app/src/pages/profile/team/job-form/job-form.tsx
- A	app/src/pages/profile/team/job-form/notice-card.scss
- A	app/src/pages/profile/team/job-form/notice-card.tsx
- A	app/src/pages/profile/team/job-form/notice-file.spec.ts
- A	app/src/pages/profile/team/job-form/notice-file.ts
- M	app/src/pages/profile/team/job-result/job-result.config.ts
- M	app/src/pages/profile/team/job-result/job-result.tsx
- M	app/src/pages/profile/team/jobs/jobs.config.ts
- M	app/src/pages/profile/team/jobs/jobs.tsx
- M	app/src/services/job.service.spec.ts
- A	app/src/stores/official.ts
- M	app/src/types/job.ts
- M	app/src/utils/chat-socket.ts
- A	app/src/utils/local-chat.ts
- A	app/src/utils/local-recruitment.ts
- A	app/src/utils/local-request.spec.ts
- A	app/src/utils/local-request.ts
- A	app/src/utils/local-role.spec.ts
- A	app/src/utils/notice-draft.spec.ts
- A	app/src/utils/notice-draft.ts
- A	app/src/utils/notice-model.spec.ts
- A	app/src/utils/notice-model.ts
- A	app/src/utils/recruitment.spec.ts
- A	app/src/utils/recruitment.ts
- M	app/src/utils/request.ts
- A	app/weapp-test/project.config.json
- A	docs/recruit-ai.md
- A	docs/recruitment-v1.md
- A	server/local/README.md
- A	server/local/official.mjs
- A	server/local/official.test.mjs
- A	server/prisma/migrations/20261222000000_job_recruitment/README.md
- A	server/prisma/migrations/20261222000000_job_recruitment/migration.sql
- M	server/prisma/schema.prisma
- M	server/src/modules/admin/admin.service.ts
- M	server/src/modules/application/application.service.spec.ts
- M	server/src/modules/application/application.service.ts
- M	server/src/modules/chat/chat.service.ts
- M	server/src/modules/job/dto/create-job.dto.ts
- M	server/src/modules/job/dto/job-filter.dto.ts
- M	server/src/modules/job/job-publication.ts
- M	server/src/modules/job/job.controller.ts
- M	server/src/modules/job/job.service.spec.ts
- M	server/src/modules/job/job.service.ts
- A	server/src/modules/job/notice-reader.spec.ts
- A	server/src/modules/job/notice-reader.ts
- A	server/src/modules/job/recruitment.spec.ts
- A	server/src/modules/job/recruitment.ts
- M	server/src/modules/profile-review/profile-review.service.ts
- A	server/tools/recruit/ai_local.py
- A	server/tools/recruit/build-form.sh
- A	server/tools/recruit/check.py
- A	server/tools/recruit/deepseek_local.py
- A	server/tools/recruit/demo.txt
- A	server/tools/recruit/form.ts
- A	server/tools/recruit/local.py
- A	server/tools/recruit/model.env.example
- A	server/tools/recruit/model.py
- A	server/tools/recruit/offline.html
- A	server/tools/recruit/offline.py
- A	server/tools/recruit/reader.py
- A	server/tools/recruit/requirements.txt
- A	server/tools/recruit/studio.html
- A	server/tools/recruit/test_model.py
- A	shared/recruitment.d.ts
- A	shared/recruitment.js
- A	"\345\220\257\345\212\250\345\256\230\346\226\271\345\212\251\346\211\213.command"
- A	"\345\220\257\345\212\250\346\213\233\345\213\237\350\257\206\345\210\253.command"
- A	"\345\220\257\345\212\250\346\231\272\350\203\275\350\257\206\345\210\253.command"
- A	"\346\234\254\346\234\272\345\205\254\345\221\212\350\275\254\346\226\207\345\255\227.command"
- A	"\350\256\276\347\275\256DeepSeek\345\257\206\351\222\245.command"
- A	"\350\256\276\347\275\256\346\231\272\350\260\261\345\257\206\351\222\245.command"

## 共同祖先至 aa54bae 的提交和文件差异
- aa54bae 2026-12-24 15:16:29 +0800 chore: bump product version to 2.0.10
- 70a21e3 2026-12-24 14:29:02 +0800 fix(app): 放开首页与详情页匿名浏览并调整冷启动落地页以符合微信审核规范
- 28a88ab 2026-12-23 18:33:56 +0800 feat(app): 拉新活动页朋友圈分享复用转发封面图并携带邀请参数
- 79f2e38 2026-12-23 18:13:51 +0800 chore: bump product version to 2.0.9
- a956bea 2026-12-23 18:12:03 +0800 feat(app): 为拉新活动页配置微信转发封面图
- 6e3e7c2 2026-12-23 14:57:25 +0800 chore: bump product version to 2.0.8
- 5f657c2 2026-12-23 14:55:52 +0800 feat(app): 支持按产品版本动态路由服务端地址及 Nginx 静态配置
- 5bcc058 2026-12-23 11:19:03 +0800 chore: bump product version to 2.0.7
- 70bf7f3 2026-12-23 11:10:46 +0800 feat(app): 首页 Banner 增加底部居中分页指示条
- c1aa329 2026-12-23 00:17:01 +0800 feat(app): 重构客服与关注页面并支持官方助手与多平台入口
- b8a8a89 2026-12-23 00:17:00 +0800 feat(server): 新增首页客服与关注入口 Banner 及后台选项
- 1907c49 2026-12-22 16:02:13 +0800 feat(app): 拉新活动规则下方新增官方助手二维码入口
- M	admin/src/pages/content/ad-banners/[id].tsx
- M	admin/src/pages/docs/AGENTS.md
- M	app/.env.production
- M	app/config/index.ts
- M	app/src/app.spec.tsx
- M	app/src/app.tsx
- M	app/src/components/home-banner/home-banner.scss
- M	app/src/components/home-banner/home-banner.spec.tsx
- M	app/src/components/home-banner/home-banner.tsx
- A	app/src/hooks/useFavorite.spec.tsx
- M	app/src/hooks/useFavorite.ts
- M	app/src/pages/admin-landing/admin-landing.tsx
- A	app/src/pages/common/contact/assets/hero-banner.jpg
- A	app/src/pages/common/contact/assets/icon-douyin.png
- A	app/src/pages/common/contact/assets/icon-official-account.png
- A	app/src/pages/common/contact/assets/icon-wechat.png
- A	app/src/pages/common/contact/assets/icon-xiaohongshu.png
- A	app/src/pages/common/contact/assets/qr-service.png
- A	app/src/pages/common/contact/assets/qr-subscription.png
- M	app/src/pages/common/contact/contact.config.ts
- M	app/src/pages/common/contact/contact.scss
- M	app/src/pages/common/contact/contact.spec.tsx
- M	app/src/pages/common/contact/contact.tsx
- M	app/src/pages/common/dev/devinfo/devinfo.tsx
- M	app/src/pages/common/legal/legal-content.ts
- A	app/src/pages/common/referral/assistant-qr.jpg
- M	app/src/pages/common/referral/referral.config.ts
- M	app/src/pages/common/referral/referral.scss
- M	app/src/pages/common/referral/referral.spec.tsx
- M	app/src/pages/common/referral/referral.tsx
- A	app/src/pages/common/referral/share-cover.jpg
- A	app/src/pages/home/detail-anonymous-browse.spec.tsx
- M	app/src/pages/home/home.tsx
- M	app/src/pages/home/job-detail/detail.tsx
- M	app/src/pages/home/match-detail/detail.tsx
- M	app/src/pages/home/player-detail/detail.tsx
- M	app/src/pages/home/team-detail/detail.tsx
- M	app/src/pages/profile/profile.tsx
- M	app/src/services/agent.service.ts
- A	app/src/services/favorite.service.spec.ts
- M	app/src/services/favorite.service.ts
- M	app/src/stores/auth.ts
- M	app/src/utils/chat-socket.ts
- M	app/src/utils/match-detail-route.ts
- M	app/src/utils/request.ts
- A	app/src/utils/server-config.spec.ts
- A	app/src/utils/server-config.ts
- M	docs/deploy.md
- A	server/client-config/README.md
- M	server/docker-compose.yml
- M	server/nginx.conf
- A	server/prisma/migrations/20261222213000_contact_home_banner/migration.sql
- A	server/public/images/contact-home-banner.jpg
- M	version.json
