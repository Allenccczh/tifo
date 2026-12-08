# TiFo Implementation Notes (Taro Version)

## Key Implementation Decisions

### WeChat Login Flow
- Frontend sends `Taro.login()` code + `Taro.getPhoneNumber()` encrypted data
- Backend calls WeChat `code2session` API for openid + session_key
- Phone number decrypted via AES-128-CBC with session_key
- User created/found by openid, JWT signed with `{ sub: userId, userType }`

### Prisma Schema Source
- All 27 Prisma models live in `server/prisma/schema.prisma` (the authoritative source)
- Type mapping: varchar→String, json→Json, tinyint→Int @db.TinyInt, nullable→`?`
- `@map("snake_case")` for DB columns, camelCase in TypeScript
- Relations defined for all FKs (1:1 user↔profile, 1:N profile→career, M:N player↔position)

### ID Number Encryption
- `id_number` field encrypted with AES-256-CBC before storing
- Key from `ENCRYPTION_KEY` env var (32-byte hex)
- IV randomly generated per encryption, prepended to ciphertext as `ivHex:encryptedHex`
- Only decrypted in admin detail endpoint (`GET /admin/players/:id`)

### Self-hosted IM
- Messages persisted in the `Message` table (`text` | `resume_link` | `status_image`)
- Conversation id is deterministic: `C2C${min}_${max}` of the two user ids
- Real-time delivery via a native-`ws` gateway at `/ws/chat?token=<jwt>` (JWT-authenticated)
- App reconnects with exponential backoff and refetches history on reconnect
- First-reply gate enforced server-side in `ConversationStateService`

### Canvas Card Rendering
- Uses `Taro.createSelectorQuery()` + Canvas 2D
- Template `config_json` defines colors and layout coordinates
- Drawing: background → name → positions → stats → highlights → QR → watermark
- Export: `Taro.canvasToTempFilePath` → `Taro.saveImageToPhotosAlbum`
- Share: `useShareAppMessage` hook returns deep link to player detail

### API JSON Fields (MySQL)
- Prisma `Json` type fields from MySQL return as **strings**, not arrays
- Always parse on receipt:
```ts
const parseJsonArray = (v: unknown): string[] => {
  if (Array.isArray(v)) return v as string[]
  if (typeof v === 'string') { try { return JSON.parse(v) } catch { return [] } }
  return []
}
```
- Affected fields: `matchTypes`, `nationalTeamExp`, `availabilityTypes`, `registrationTypes`, `competitions`, `currentLocations`, `propertyLocations`, `proLeagues`, `galleryUrls`, `formerNames`

### State Management (Zustand)
```ts
// src/stores/auth.ts
interface AuthState {
  token: string | null
  userId: number | null
  userType: number   // 0=未选择, 1=球员, 2=球队, 9=管理员
  isGuest: boolean   // guest browsing flag (session-only, userType stays 0)
  nickname: string | null
  phone: string | null
}
```
- Persist only authenticated non-guest sessions
- Rehydrate on app launch from storage, but never restore guest state

### Request Utility
```ts
// src/utils/request.ts
const BASE_URL = process.env.TARO_APP_SERVER_API_PATH        // /api/v1 (H5) or full origin+path (weapp), set at build time
const SERVER_ORIGIN = process.env.TARO_APP_SERVER_URL || ''  // used to resolve relative file URLs
```
- Auto-inject JWT from Zustand store
- Handle 401 → clear token → redirect to the profile (login) page

### Guest Mode Guarding
- Guest entry sets `isGuest: true` (with `userType` staying `0`)
- `useGuestGuard()` shows a unified modal before entering protected pages or actions
- Public browse routes no longer rely on `401` fallback behavior because their backend endpoints are now intentionally public

#### Auth Store Guest Rules

`src/stores/auth.ts` implements guest state with these rules:

- Guest mode is a dedicated `isGuest` boolean; `userType` stays `0` (unselected)
- Guest state removes persisted auth instead of storing it (storage key `tifo_auth` is written only when `token && !isGuest`)
- `rehydrate()` never restores guest state from storage

#### Entry Flow

There is no dedicated launch page; guest browsing is entered by setting the flag explicitly:

```ts
setAuth({ token: null, userId: null, userType: 0, isGuest: true })
```

The login flow clears guest intent (`isGuest: false`) on successful real login so the authenticated flow is not polluted by previous guest state.

#### Shared Guard

`src/utils/guestGuard.ts` centralizes the restricted-action modal:

- Authenticated non-guest users pass through
- Guests and anonymous users see the same modal
- Confirm action relaunches to `/pages/profile/profile`

#### Guarded Pages and Actions

The current guest guard is attached to:

- Chat list and room pages
- Player and team form pages
- Card select and preview pages
- Chat CTAs on player and team detail pages
- Profile page guest-only CTA panel

#### Guest Verification

To verify guest mode end to end, launch the app, choose `游客浏览`, and walk through browse and protected flows against a running backend. `TARO_APP_SERVER_URL` + `TARO_APP_SERVER_API_PATH` must point to a reachable backend so anonymous list/detail requests can be verified.

### Backend Guest Support
- `GET /players`, `GET /players/:id`, `GET /teams`, and `GET /teams/:id` are explicitly public
- Controller detail handlers accept optional current-user context
- Service access rules remain unchanged: approved content is public, unapproved content is owner-only

### Multi-picker Component
- `data-*` attributes in WeChat may return numbers even for string IDs
- Always `String(dataset.id)` when reading, use `findIndex(s => String(s) === id)`
- Store `selected: boolean` directly on option items to avoid `.indexOf()` in JSX
  (React JSX can handle this natively unlike WXML)

### Taro-specific Notes
- Use `Taro.navigateTo` / `Taro.switchTab` / `Taro.redirectTo` for navigation
- `useLoad` hook = `onLoad` lifecycle
- `useDidShow` hook = `onShow` lifecycle
- `useReachBottom` hook = `onReachBottom`
- `usePullDownRefresh` + `Taro.stopPullDownRefresh()` = pull-to-refresh
- Page config via `definePageConfig` or `export const config = ...` in same file
