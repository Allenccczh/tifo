# Profile pages architecture

## Overview

`profile.tsx` is the package entry for session bootstrap, WeChat login, role-based navigation, and player/team audit-status refresh.

## Auth flow

- The page reads `token`, `nickname`, `userType`, `isGuest`, `clearAuth`, and `setAuth` from `useAuthStore()`.
- Guests and missing-token users see a WeChat phone-login button.
- All login methods require an unchecked-by-default agreement checkbox. The page owns the in-memory consent state and passes a shared `beforeLogin` check to both password forms. Agreement links do not change consent; reading and returning or switching login methods retains the current choice. Successful login or logout resets it, and it is never stored locally.
- Before consent, the WeChat button has no authorization `openType` and only prompts the user to read and agree; the phone callback also checks consent before calling login APIs. Agreement consent does not replace the existing WeChat privacy authorization flow, and public browsing remains available without consent.
- `handleGetPhoneNumber()` sends the callback's dynamic phone `code` together with a separate `Taro.login()` code. All login methods share `handleLoginSuccess()` to establish the session. WeChat phone authorization offers an optional avatar picker if the account has no avatar. Completing or skipping it proceeds to role creation if needed. Password login keeps the original role flow.
- 「我的」 shows the avatar hint below the header identity row. The hint and the round avatar share the same selector and upload handler. On WeChat, users can use the native `chooseAvatar` picker or select an original from the album. Album images are only resized when their longest edge exceeds 1024 pixels, with their aspect ratio preserved. H5 uses local file selection. A successful save updates the session avatar. A failed upload lets the user retry or skip without signing out.
- App launch restores persisted auth before routing. Missing-token and guest sessions are sent to this login page, including shared-link launches; authenticated launches retain their target. Startup navigation waits for the next render tick so H5 routing is initialized.
- Authorization and WeChat API failures show an explicit fallback message; in the Mini Program, the phone-password form remains available behind the `使用账号密码登录` entry and is collapsed by default, while H5 keeps the form visible.

## Role-based UI

- `profile-grid-config.ts` defines separate main and secondary grids for player, team, and admin roles.
- `handleGridClick()` centralizes navigation and submit behavior.
- `RoleSwitchPopup` and `NicknameDialog` are controlled from page state.
- The top-right `切换/创建角色` entry remains available to every logged-in account, with a larger, contrasting button and the current player/team label.

## Profile refresh behavior

- `useDidShow()` refreshes the active player or team profile when a token exists; successful in-page role switches trigger the same role-aware refresh immediately.
- Each visit waits for `refreshAuth()` before checking the latest roles. Logged-in accounts with no roles see the picker; player, team, admin and multi-role accounts do not. Closing it suppresses further prompting during that visit, but returning from another page checks again. Page hide/unmount, manual picker opening/dismissal, login and account changes invalidate pending checks. Refresh failure uses the existing cached auth state.
- `submitPlayerForReview()` triggers a toast and then reloads the player profile.
- Team saves already reset `auditStatus` to pending on the server, so the team audit badge is read-only and no separate submit action is exposed.
- Logout clears auth state and relaunches to the home page.
