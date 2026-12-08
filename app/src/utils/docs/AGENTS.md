# App utilities

This module group contains shared non-visual helpers used across pages and services.

## Quick reference

- Request transport: `request.ts`
- Guest blocking: `guestGuard.ts`
- Date/time formatting: `dateTime.ts` (`formatTime`, `formatConvTime`, `getDateLabel`)
- Misc helpers: `helpers.ts`, `canvas.ts`, `validator.ts`, `labels.ts`

## Key concepts

- `request.ts` is the single transport contract for normal API calls and uploads.
- HTTP request failures retain `statusCode` on the Error, allowing editors to distinguish a genuine missing profile (404) from transient read failures without opening an unsafe empty form.
- `guestGuard.ts` is the reusable interaction gate for protected flows.
- `globalShare.ts` is imported by the app entry and uses Taro's `modifyPageObject` hook on weapp to provide default friend/Moments callbacks on every page. Existing page callbacks take precedence. Friend shares open home and use `zhaoti-share.png`, a 600×480 (5:4) white cover with the original logo contained in the centered 384×384 area; Moments retain the square `zhaoti.png` and preserve the current page and its query parameters.
- Other utilities stay focused and are consumed by pages or shared components rather than owning domain state.

- Profile completeness is calculated by the server. The player header reads the read-only profileScore; the former duplicate client calculator and its tests have moved to the server.
