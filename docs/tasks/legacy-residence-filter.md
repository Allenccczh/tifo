# 常住地旧资料筛选兼容

- 测试服曹蓓榆（球员ID12）保存了常住地展示文字“浙江省台州市天台县”，但结构化 `residenceProvince`、`residenceCity` 均为空。原查询只比较结构化字段，因此常住台州或浙江全省均返回0条；与此前修复的虚拟列表空白是不同原因。
- 查询增加旧文本兼容：只在两个结构化字段均为null时，按完整省市前缀匹配直连或一个空格分隔的历史文字。全省按省前缀匹配。已有结构化字段优先，城市短名/中间包含地名不推断；SQL通配符作为字面量处理。
- 共用条件同时用于新两组参数、旧regions/regionType及旧省市参数，在数据库内筛选、计数、排序和分页。未改数据库、未回填历史字段。

## 验证

- Server48套件567单测、服务端构建及微信测试服构建通过。
- 真实MySQL地区回归11项通过，包含直连/空格旧文字、错误城市、结构化冲突、仅部分结构化、下架隐藏、短名/文本中间包含不命中、全省、户籍组合、旧参数、分页及SQL通配符。
- H5真实本地API/MySQL用同格式临时资料验证“常住浙江省／台州市”能返回并显示卡片，截图 `.playwright/screenshots/legacy-residence-filter-fixed.png`；临时用户及档案已清理。

## 主线与测试部署（2026-11-17）

- 独立审查通过，无阻塞问题；merge commit `5f8a8c67f6c2807aba8a849508902d2da9ae98a2` 已推送main，保留实现和测试提交；功能分支已删除。
- Gitea创建PR仍返回HTTP500及 `exit status 0xc0000142`，PR/Copilot审查未完成，独立审查不等同于Copilot审查。
- 仅更新测试API `/home/ubuntu/cuji-test/server`，版本 `1.20261117.0759.0`。发布目录 `/home/ubuntu/cuji-test/releases/legacy-residence-5f8a8c6` 保留源码、旧源码备份、旧档案快照、构建及验收日志；旧镜像标签 `tifo-test-api:before-legacy-residence-5f8a8c6`。
- 部署前复现ID12常住筛选不命中；部署后6项真实HTTPS验收通过：常住台州市、浙江全省、户籍/常住组合、新旧两种参数均命中，常住杭州市不误匹配。该档案除账号元信息外完整响应（含位置关系及修改时间）与部署前完全一致，结构化常住字段仍null，未回填或改写业务数据。
- H5连接测试服真实API按常住浙江省台州市筛选并显示曹蓓榆，截图 `.playwright/screenshots/legacy-residence-cao-test-server.png`。
- 测试Compose、环境文件和Nginx配置校验一致；正式API与共享网关的容器、镜像及启动时间均未变化。本次未更新客户端，现有测试开发包 `1.20261117.958` 直接使用修复，无需重新上传；正式环境未发布。
