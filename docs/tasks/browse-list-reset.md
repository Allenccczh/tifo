# 发现页筛选后虚拟列表空白

- 测试服“户籍浙江省／台州市”接口返回曹蓓榆（ID12），但先向下滚动后再筛选会显示空白。原因是NutUI VirtualList保留旧 `start.current`，新列表变短后仍按旧起点切片，取不到可见数据。
- 共用列表hook在成功且未被新请求替代的reset响应后递增 `listVersion`，三个域的VirtualList使用域名与版本组合的React key，重建滚动索引及缓存。分页追加保留位置，失败和过期响应不重置列表。
- 本次不改接口、数据库或业务筛选条件。

## 验证

- App70文件533项单测、测试服小程序构建通过。新增回归覆盖分页保留版本、单条/空结果替换、失败保留和乱序响应忽略。
- H5通过Playwright Chrome请求测试服真实球员API，先滚动超过600px再筛选浙江省台州市，接口返回曹蓓榆且页面显示1张卡片、scrollTop为0。重新清除、滚动、搜索曹蓓榆，以及零结果空态验证通过。
- 截图 `.playwright/screenshots/list-reset-hukou-fixed.png`、`list-reset-search-fixed.png`、`list-reset-empty-fixed.png`；未写入测试服数据。

## 主线与测试开发包（2026-11-17）

- 独立审查通过，无阻塞发现；确认VirtualList重建不会卸载PullToRefresh父组件，刷新Promise流程保留。
- 通过merge commit `9164b06898cd84e42c09ccdf9a9d467a411c0491` 合入并推送main，保留实现和测试提交；本地及远端功能分支已删除。
- Gitea创建PR仍返回HTTP500及 `exit status 0xc0000142`，PR和Copilot审查未完成。按用户明确的修复、合并及测试上传指令继续交付，不将独立审查等同于Copilot审查。
- 微信测试开发包 `1.20261117.958`，机器人1，基于上述合并提交的干净工作区重新构建上传，连接 `https://dev.cuji-dev.cloud`；上传退出码0，返回版本确认与完整 `subPackageInfo`。
- 测试API健康，台州户籍接口返回1条（ID12）；API版本仍为 `1.20261117.0703.0`。本次只修复客户端，未部署服务端或更新数据库；正式环境未发布。体验版设置及真机验收由后续人工处理。
