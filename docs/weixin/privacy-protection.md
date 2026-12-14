# 微信小程序隐私保护指引

*Updated: 2026-12-14 - 更新微信默认隐私授权和兑换链接复制排障说明。*

## Official post

- 标题：关于小程序隐私保护指引设置的公告
- 发布方：微信团队
- 发布时间：2023-08-10
- 最后编辑：2023-09-17
- 链接：https://developers.weixin.qq.com/community/develop/doc/00042e3ef54940ce8520e38db61801
- 隐私指引填写说明：https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/index.html
- 隐私协议开发指南：https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html
- 信息与接口映射：https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/miniprogram-intro.html

## Post summary

自 2023-10-17 起，涉及处理用户个人信息的小程序必须满足以下要求：

1. 在小程序管理后台设置《小程序用户隐私保护指引》。
2. 在指引中声明实际处理的个人信息类型。未声明的信息对应的接口或组件会被直接禁用。
3. 在调用隐私接口前同步用户同意状态。可以使用微信官方自动弹窗，也可以通过 `wx.onNeedPrivacyAuthorization` 自定义提示；`wx.requirePrivacyAuthorize` 可主动触发授权流程。
4. 代码提审时，在「用户隐私保护设置」中声明是否采集用户隐私。

后台声明和用户同意同步缺一不可。自定义授权弹窗不是强制要求，也不能替代小程序管理后台的信息类型声明。自 2023-10-17 起，隐私检查不再依赖 `__usePrivacyCheck__` 配置。未注册 `wx.onNeedPrivacyAuthorization` 时，微信会展示官方授权弹窗；一旦注册自定义监听器，处理函数必须调用 `resolve`，否则隐私接口会一直等待。

## TiFo phone login incident

当前小程序 AppID 见 `app/project.config.json`。

微信开发者工具调用 `getPhoneNumber` 时曾返回：

```text
getPhoneNumber:fail api scope is not declared in the privacy agreement, errno:112
```

该错误发生在微信平台调用业务服务端之前，表示当前 AppID 的《小程序用户隐私保护指引》未声明手机号码。重新构建小程序或修改 Server 均无法绕过。

### Resolution status

2026-08-09 微信公众平台显示隐私保护指引设置成功，已声明：

- 微信昵称、头像
- 手机号
- 实名认证上线前还需声明姓名、身份证号码及“用于身份信息真实性与一致性核验”的用途，并同步披露腾讯云慧眼作为受托处理方。

生成内容见 [generated-privacy-agreement.md](generated-privacy-agreement.md)。针对 `errno:112`，微信官方错误说明称补充的隐私类型声明约 5 分钟后生效。现网版本通过「账号设置 - 服务内容声明」单独更新隐私指引，隐私审核通过后即可生效，无需重新发布代码；提审中的开发版本需在代码提审页面维护其独立的隐私指引。

当前源代码还使用 `chooseImage`、`saveImageToPhotosAlbum` 和 `setClipboardData`。正式发布前应核对“选中的照片或视频信息”“相册（仅写入）”“剪切板”三类声明是否已生效。

### Required platform configuration

1. 登录微信公众平台的小程序管理后台。
2. 打开「用户隐私保护指引」。
3. 声明收集「手机号码」。
4. 用途填写“一键登录及账号识别”，并按实际业务补充使用场景。
5. 提交隐私保护指引审核，等待审核通过并生效。
6. 提交新代码审核时，在提审页面同步开发版本的隐私指引，并选择采集用户隐私。
7. 开发者工具中等待声明同步后，清除授权数据和缓存并重新编译。

### Existing code integration

| Area | File | Status |
|------|------|--------|
| Enable privacy checks | `app/src/app.config.ts` | `__usePrivacyCheck__: true` |
| Privacy prompts | `app/src/app.tsx` | Leaves authorization to WeChat without registering `onNeedPrivacyAuthorization` |
| Phone number login | `app/src/pages/profile/profile.tsx` | Uses `getPhoneNumber\|agreePrivacyAuthorization` after the user accepts the agreement |
| Reward link copy | `app/src/pages/common/referral/referral.tsx` | Calls `setClipboardData` and keeps the link selectable for manual copy if authorization is denied |

## Troubleshooting

| Error | Meaning | Action |
|------|---------|--------|
| `errno:112` | Required information type is absent from the published privacy agreement | Add the information type in the WeChat backend and publish the agreement |
| Authorization popup does not appear | Declaration may not be effective yet, authorization data may be cached, no declared privacy API was triggered, or a custom listener did not call `resolve` | Wait for the declaration to take effect, clear authorization data, trigger the privacy API again, and verify every custom listener path calls `resolve` |
| User rejects authorization | Expected user decision | Keep the phone and password login fallback |
| Phone code reaches Server but login fails | Business API or WeChat server exchange failed | Inspect the app request and Server logs |
