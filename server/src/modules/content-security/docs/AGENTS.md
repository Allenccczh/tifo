# content-security module

WeChat 内容安全 (content moderation) gateway for all user-generated content.

## What it does

`ContentSecurityService` screens UGC against WeChat's security APIs before it is
persisted or sent:

- `assertTextSafe(content, userId?)` — `msg_sec_check` v2 (text). Accepts a single
  string or an array of parts (trimmed, empties dropped, checked as one payload).
- `assertImageSafe(buffer, mimeType, userId?)` — `img_sec_check` (image upload).

Both throw `BadRequestException` (→ `{ code != 0 }`) with a friendly Chinese
message when WeChat flags the content as risky.

The app `access_token` is fetched through the shared `cgi-bin/stable_token`
provider and cached in memory until ~60s before expiry. `msg_sec_check` v2 requires the submitting user's
openid; it is resolved from `userId` via Prisma.

## Policy

- **Disabled / no-op** when `WECHAT_APPID` or `WECHAT_SECRET` is unset — keeps
  local dev, H5 and unit tests working without WeChat credentials.
- **Fail-closed** on an explicit `risky` verdict (reject the write).
- **Fail-open** on infrastructure errors (token/network/API failures are logged
  and the write is allowed) so a WeChat outage never takes the app down.

## Known limitation — large images

The synchronous `img_sec_check` only accepts images up to ~1MB, while uploads are
allowed up to `UPLOAD_MAX_SIZE` (default 10MB). Images larger than ~1MB are
**skipped (allowed) with an explicit warning log** rather than sent to WeChat
(which would error and be swallowed by the fail-open path). Screening larger
media properly requires the asynchronous `mediaCheckAsync` + result callback
(needs a callback controller, signature verification, and a `FileRecord`
trace-id mapping) — tracked as a follow-up. If un-screenable large images must be
rejected instead of allowed, that is a product decision to revisit here.

## Module is `@Global()`

Inject `ContentSecurityService` anywhere without importing the module.

## Call sites

- `chat.service.sendMessage` — text messages
- `auth.service.updateProfile` — nickname
- `player.service` create / updateMyProfile — profile free-text
- `team.service` create / updateMyProfile — profile free-text
- `job.service` create / update — title / requirements / description
- `competition-suggestion.service.submit` — name / region / note
- `file.service.uploadFile` — uploaded images
