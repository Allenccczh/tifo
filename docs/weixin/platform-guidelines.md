# 微信平台规范

*维护者 / 上传开发者：Allen*  
*隐私协议法定开发者：上海久集信息科技有限责任公司（以微信公众平台当前生效内容为准）*  
*Updated: 2026-10-22*

本文档是 TiFo 微信平台配置与发布规范的统一入口。后续新增或调整微信平台相关规范时，必须同步记录到本文档；具体故障背景可拆分到同目录专题文档。

## 小程序代码上传

- 上传方式统一使用微信官方 `miniprogram-ci`，不使用微信开发者工具界面或开发者工具 CLI 作为标准上传路径。
- 上传目标 AppID 读取 `app/dist/project.config.json`。
- 上传私钥路径固定为 `conf/private.<appid>.key`；缺失时停止上传并报告，不生成或替换密钥。
- 执行上传的公网 IP 必须配置在微信公众平台「开发管理 → 开发设置 → 小程序代码上传」白名单中。
- 上传前工作区必须干净，确保包体能对应到确定的 Git `HEAD`。

### 版本号

微信上传版本号默认格式：

```text
1.<date>.<gitVersion>
```

- `date`：上传当天日期，格式为 `yyyyMMdd`。
- `gitVersion`：上传提交的 Git 提交计数，即 `git rev-list --count HEAD`。
- 示例：日期为 `20260903`、提交计数为 `428` 时，版本号为 `1.20260903.428`。

### Windows 上传命令

在仓库根目录执行：

上传前必须选择客户端连接目标；两种开发包使用同一 AppID，区别是构建时写入的服务器地址：

| 目标 | 连接地址 | 构建并上传命令 |
|------|----------|----------------|
| 测试服 | `https://dev.cuji-dev.cloud` | `pnpm --dir app run mp:upload:test` |
| 正式服 | `https://cuji-dev.cloud` | `pnpm --dir app run mp:upload:production` |

默认 `mp:upload` 和 `mp:preview` 连接测试服。正式服包须在测试通过并获得用户明确许可后上传。两种上传命令均先重新构建，构建成功后才上传，避免复用上一次另一环境的包；共用 `app/dist/`，禁止并行构建 / 上传。不要通过手改 `app/.env.production` 切换环境，也不要使用仅上传已有产物的 `node app/scripts/upload.js upload` 来选择环境。

```powershell
if (git status --porcelain) { throw '工作区不干净，请先提交修改' }

$date = Get-Date -Format 'yyyyMMdd'
$gitVersion = (git rev-list --count HEAD).Trim()
$env:CI_VERSION = "1.$date.$gitVersion"
$env:CI_DESC = '填写本次上传说明'

pnpm --dir app run mp:upload:test
```

`app/scripts/upload.js` 默认使用机器人 `1`；确需切换时通过 `CI_ROBOT` 指定。上传成功必须同时满足：进程退出码为 `0`、输出包含 `[upload] version=...` 和完整 `subPackageInfo`。

上传只生成微信后台的开发版本。满足上述成功条件后，自动化小程序发布任务即完成，回报上传版本号和机器人编号即可；无需核对或设置体验版，也不要求微信公众平台浏览器登录或连接。体验版设置与确认、提交审核和正式发布交由后续人工处理。

## 审核提醒与服务号关注

用户主动点击「去关注服务号」时同步调用 [wx.openOfficialAccountProfile](https://developers.weixin.qq.com/miniprogram/dev/api/navigate/wx.openOfficialAccountProfile.html)，传入服务号原始 ID `gh_8b54103b9d5b`。该接口从微信基础库 3.7.10 开始支持，目标账号需为同主体或关联主体。更换服务号时同步核对小程序的原始 ID 配置和服务端账号。

用户在微信主页自行关注。返回小程序后以服务端核验为准。接口不可用或调用失败时才展示搜索、复制名称和手动刷新。详见[审核提醒验收](review-notifications.md)。

## 平台隐私

- 平台规范维护者或代码上传负责人可以是个人；隐私协议中的“开发者”是承担个人信息处理责任的法律主体，两者不得混写。
- 当前隐私协议法定开发者记录为上海久集信息科技有限责任公司；变更时以微信公众平台生效内容为准，并同步更新本文档及隐私专题文档。
- 隐私接口、声明信息和排障记录见 [privacy-protection.md](privacy-protection.md)。

## 常见上传错误

| 错误 | 处理 |
|------|------|
| 私钥文件不存在 | 停止上传，报告缺失的 `conf/private.<appid>.key` |
| `invalid ip` / `errCode -10008` | 将错误中的公网 IP 加入「小程序代码上传」白名单后重试 |
| 上传进程退出码非 `0` | 视为失败，不在微信后台继续设置体验版或提交审核 |

## 启动更新检测

每次冷启动通过更新管理器监听微信自动检查、下载的结果。下载完成后弹窗仅提供“立即更新”，确认后重启。下载失败提示关闭后重试；H5 不调用。开发者工具可模拟更新；开发包上传成功不代表正式版升级验证完成。
