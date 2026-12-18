# 服务号资料审核提醒

球员、球队、经纪人共用账号级设置。用户在资料提交页或「我的 → 账户管理」开启提醒。未关注时展示关注组件和搜索指引。取关清空关注映射，保留用户选择。重新关注后只接收后续审核结果。关闭、换绑或注销后旧授权无法用于发送。

## 联调顺序

1. 在目标库执行 `pnpm --dir server run db:migrate:prod` 并重新生成 Prisma Client。迁移仅新建三张表。保持 `WECHAT_OA_ENABLED=false`，此时不启动同步或发送任务。
2. 将 [服务端配置示例](../../server/.env.example) 中的 `WECHAT_OA_*` 仅写入服务端环境。核对服务号名称、AppID、AppSecret、服务器出口 IP 白名单、Token 和 43 位 EncodingAESKey。原有 `WECHAT_APPID`、`WECHAT_SECRET` 继续用于小程序。不要在前端或日志中保存密钥。
3. 在微信开放平台核对两个应用归属同一账号，在服务号后台核对关联的小程序，在小程序后台设置关注组件。用同一微信号登录小程序并关注服务号，核对两端返回的 [UnionID](https://developers.weixin.qq.com/doc/service/guide/product/unionid.html) 完全一致。无法匹配时不发送。
4. 从服务号后台复制两个完整模板 ID。通过模板 56483 填入 `WECHAT_OA_REVIEW_APPROVED_TEMPLATE_ID`，未通过模板 71230 填入 `WECHAT_OA_REVIEW_REJECTED_TEMPLATE_ID`。后台优先展示字段均选审核时间。应用会用[模板列表](https://developers.weixin.qq.com/doc/service/api/notify/template/api_getalltemplates.html)核验 ID、标题及字段。
5. 测试环境先保持 `WECHAT_OA_ALLOW_ALL=false` 和空的 `WECHAT_OA_TEST_USER_IDS`，设置 `WECHAT_OA_ENABLED=true` 并重启。此时可以验证回调和同步关注列表，所有账号的发送权限均关闭。选择安全模式与 XML，测试回调为 `https://dev.cuji-dev.cloud/api/v1/wechat/official/callback`，正式回调为 `https://cuji-dev.cloud/api/v1/wechat/official/callback`。同一服务号同时只使用一个环境接收事件，勿切换正在使用的生产回调进行测试。
6. 核验通过后，内部测试服设置 `WECHAT_OA_ALLOW_ALL=true`，清空 `WECHAT_OA_TEST_USER_IDS`，仅重建测试 API。所有测试服登录用户都可自愿开启，服务端不检查体验版成员资格。若要限制联调范围，将开关改为 `false` 并填入逗号分隔的测试账号数字 ID。确认消息打开的小程序实际连接目标 API，测试与正式数据库的审核 ID 相互独立。正式环境须单独获得发布授权。
7. 三种角色各驳回一次、重新提交后通过一次。检查每次只有一条通知，时间为北京时间，驳回原因仅在登录后的对应记录中展示。测试退出登录后从消息进入、切换身份、错误账号、取关、重新关注和关闭提醒。限账号联调时另测白名单外用户。检查任务的 `msg_id`、回执及实际收件。需要停用时关闭总开关并重启服务。

## 运行与排查

- 启动时及每 6 小时分页同步存量关注者，每批查询最多 100 人。失败后 5 分钟重试。只有完整扫描成功才清理未出现的旧映射。回调和发送前的实时核验会更新本地状态。关注者无 UnionID 时，需核对开放平台配置并重新同步。历史用户缺少 UnionID 时重新微信登录或在小程序开启提醒。
- 管理员通过或驳回待审资料时，同一事务写入审核结果与符合条件的任务。职位、实名、取消、下架、非本轮审核和历史记录不发。任务按审核 ID 唯一，每秒最多领取 5 条。发送前再次核验开关、身份、关注关系和模板。超过 10 分钟未发送的任务跳过。
- [微信模板消息](https://developers.weixin.qq.com/doc/service/api/notify/template/api_sendtemplatemessage.html)通过时发送 `thing9` 角色和 `time7` 审核时间，驳回时发送 `time8` 审核时间和 `thing10` 审核项目。点击进入 `pages/profile/review-result/review-result?id={审核记录ID}`。
- 在 `review_notification_delivery` 按 `review_id` 查询。`pending` 等待发送，`sending` 已领取，`accepted` 微信受理，`delivered` 成功回执，`skipped` 条件失效，`failed` 明确失败。预检异常、系统繁忙或令牌失效最多重试两次。发送超时或领取后进程异常中断标记为 `unconfirmed`，先核对服务号记录，不自动补发。
- 本地验证可运行 `pnpm --dir server test:e2e --runInBand review-notification`，需要已迁移的独立测试库。用例在本地模拟微信接口和加密回调。
