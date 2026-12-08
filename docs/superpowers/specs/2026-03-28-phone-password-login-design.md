# Phone + Password Login

## Summary

Add manual phone number + password login/registration as an alternative to WeChat `getPhoneNumber`, enabling login without WeChat certification.

## Database

Add `password` field to User model:

```prisma
password  String?  @db.VarChar(255)  // bcrypt hash, null for WeChat-only users
```

- WeChat-only users: `password` is null
- Phone-registered users: `password` is bcrypt hash

## Backend

### New endpoint: `POST /auth/login/phone`

Replaces the dev-only `/auth/login/dev`. Marked `@Public()` (no auth required).

**Request:**
```json
{ "phone": "13800001111", "password": "abc123" }
```

**Validation:**
- `phone`: required, 11-digit Chinese mobile format
- `password`: required, min 6 characters

**Logic:**
1. Phone not found → create User with bcrypt-hashed password, openid = `phone_${phone}`, return JWT
2. Phone found + has password → verify with bcrypt, return JWT or 401
3. Phone found + no password (WeChat user) → set password, return JWT

**Response:** Same `LoginResponse` shape as existing endpoints: `{ token, userId, userType, nickname, avatarUrl, phone }`

### Dependencies

- `bcryptjs` package for password hashing (pure JS, no native build issues)

### Removed

- `/auth/login/dev` endpoint removed (replaced by `/auth/login/phone`)

## Frontend

### New component: `PhoneLoginForm`

Location: `src/components/phone-login-form/PhoneLoginForm.tsx`

- Phone input (NutUI `Input`, type tel)
- Password input (NutUI `Input`, type password)
- Submit button (NutUI `Button`)
- Calls `authService.loginByPhone(phone, password)`
- On success, calls `onLoginSuccess(res)` callback

### Login page changes (profile.tsx)

Layout when not logged in:
```
[微信手机号一键登录]
─── 或 ───
[手机号输入]
[密码输入]
[登录 / 注册]
```

WeChat button stays. PhoneLoginForm added below with a divider.

### Auth service changes (auth.service.ts)

Update `loginByPhone(phone, password)` to call `POST /auth/login/phone` with both fields.

## Out of scope

- Forgot password flow
- SMS verification codes
- Changes to WeChat login flow
- Changes to auth store structure
