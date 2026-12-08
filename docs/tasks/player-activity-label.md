# 球员卡片活跃文字

- 在发现页球员卡片底部姓名右侧，按真实账号 `user.lastActiveAt` 显示文字：北京时间当天为“今日活跃”，其余近72小时为“最近活跃”；缺失、过期或异常时间隐藏。
- 仅球员浏览接口补充活跃时间，复用现有登录/前台活动记录。显示活跃文字时限制常住地宽度并允许换行，保证姓名可读。

## 验证

- App69文件528项测试、Server48套件563项测试通过；小程序构建通过。
- H5实际本地接口验证无记录隐藏；临时浏览器响应覆盖今日、48小时、96小时和null，不修改数据库。375px、320px截图分别为 `.playwright/screenshots/player-activity-375.png`、`player-activity-320.png`。
- 内置浏览器未连接，使用Playwright Chrome完成页面验证。独立审查发现长地址挤压姓名，已修复并通过复审。

## 主线与测试发布（2026-11-17）

- 使用merge commit `e682e740c754b36a06b1bd6d04b536af6003e1d0` 合入并推送main，保留两个实现提交；功能分支已删除。
- Gitea创建PR仍返回HTTP500及 `exit status 0xc0000142`，PR和Copilot审查未完成；独立审查不等同于Copilot审查。按用户明确的合并与测试交付指令执行，并记录流程缺口。
- 测试API部署到 `/home/ubuntu/cuji-test/server`，版本为 `1.20261117.0633.0`。HTTPS实测14个球员返回的活动时间逐条匹配测试库，其中3个有真实活跃记录；用户字段白名单及敏感字段排除检查通过。
- 发布目录 `/home/ubuntu/cuji-test/releases/activity-e682e74` 保留部署源码、旧源码备份、构建日志及验证脚本；旧镜像标签为 `tifo-test-api:before-activity-e682e74`。测试Compose、环境文件、Nginx配置校验保持一致，正式API与共享网关的容器、镜像、启动时间保持不变。
- 微信测试开发包 `1.20261117.948`，机器人1，基于上述合并提交的干净工作区上传，连接 `https://dev.cuji-dev.cloud`；退出码0、版本确认和完整 `subPackageInfo` 均返回。
- 本次未发布正式环境；开发包上传后的体验版设置与真机验收由人工处理。
