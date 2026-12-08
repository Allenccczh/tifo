# Phone + Password Login Implementation Plan

> **Status: Implemented.** `loginByPhone` ships in [server/src/modules/auth/auth.service.ts](../../../server/src/modules/auth/auth.service.ts) and the `PhoneLoginForm` component is wired into the mini-program login surface. Kept here as historical reference; unchecked boxes below should be read as "already done", not "to do".

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add manual phone + password login/registration as an alternative to WeChat getPhoneNumber.

**Architecture:** Add `password` column to User table (bcrypt hash, nullable for WeChat users). Replace dev-only `/auth/login/dev` with production-ready `POST /auth/login/phone` that handles auto-registration and login. Add PhoneLoginForm component to the mini-program login screen.

**Tech Stack:** NestJS, Prisma, bcryptjs, Taro React, NutUI

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `server/prisma/schema.prisma` | Add `password` field to User model |
| Create | `server/src/modules/auth/dto/phone-login.dto.ts` | Validation DTO for phone+password |
| Modify | `server/src/modules/auth/auth.service.ts` | New `loginByPhone(phone, password)` with bcrypt |
| Modify | `server/src/modules/auth/auth.controller.ts` | Replace `/login/dev` with `/login/phone` |
| Modify | `app/src/services/auth.service.ts` | Update `loginByPhone` to send password |
| Create | `app/src/components/phone-login-form/PhoneLoginForm.tsx` | Phone+password form component |
| Modify | `app/src/pages/profile/profile.tsx` | Add PhoneLoginForm below WeChat button |

---

### Task 1: Add password field to User model

**Files:**
- Modify: `server/prisma/schema.prisma:17-40`

- [ ] **Step 1: Add password field to User model**

In `server/prisma/schema.prisma`, add `password` after `avatarUrl` (line 24):

```prisma
  password  String?  @db.VarChar(255)
```

The User model lines 17-26 should look like:

```prisma
model User {
  id        Int      @id @default(autoincrement()) @db.UnsignedInt
  openid    String   @unique @db.VarChar(64)
  unionid   String?  @unique @db.VarChar(64)
  phone     String?  @db.VarChar(20)
  userType  Int      @default(0) @map("user_type") @db.TinyInt
  nickname  String?  @db.VarChar(50)
  avatarUrl String?  @map("avatar_url") @db.VarChar(500)
  password  String?  @db.VarChar(255)
  isActive  Boolean  @default(true) @map("is_active")
```

- [ ] **Step 2: Generate migration and update Prisma client**

Run from `server/`:
```bash
pnpm run db:migrate
```

When prompted for migration name, use: `add_user_password`

Expected: Migration creates `password` column (nullable VARCHAR 255) on `user` table.

- [ ] **Step 3: Regenerate Prisma client**

Run from `server/`:
```bash
pnpm run db:generate
```

Expected: Prisma client regenerated with `password` field on User type.

- [ ] **Step 4: Commit**

```bash
git add server/prisma/
git commit -m "feat: add password field to User model"
```

---

### Task 2: Create phone login DTO and update auth service

**Files:**
- Create: `server/src/modules/auth/dto/phone-login.dto.ts`
- Modify: `server/src/modules/auth/auth.service.ts:1-89`

- [ ] **Step 1: Create PhoneLoginDto**

Create `server/src/modules/auth/dto/phone-login.dto.ts`:

```typescript
import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

export class PhoneLoginDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^1\d{10}$/, { message: '请输入正确的手机号' })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: '密码至少6位' })
  password: string;
}
```

- [ ] **Step 2: Update auth service loginByPhone method**

In `server/src/modules/auth/auth.service.ts`, add bcrypt import at top:

```typescript
import * as bcrypt from 'bcryptjs';
```

Replace the existing `loginByPhone` method (lines 67-89) with:

```typescript
  async loginByPhone(phone: string, password: string) {
    const user = await this.prisma.user.findFirst({ where: { phone } });

    if (!user) {
      // New user: register
      const hashed = await bcrypt.hash(password, 10);
      const created = await this.prisma.user.create({
        data: { openid: `phone_${phone}`, phone, password: hashed, userType: 0 },
      });
      const token = this.jwtService.sign({ sub: created.id, userType: created.userType });
      return {
        token,
        userId: created.id,
        userType: created.userType,
        nickname: created.nickname,
        avatarUrl: created.avatarUrl,
        phone: created.phone,
      };
    }

    if (user.password) {
      // Existing user with password: verify
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        throw new UnauthorizedException('手机号或密码错误');
      }
    } else {
      // WeChat user without password: bind password
      const hashed = await bcrypt.hash(password, 10);
      await this.prisma.user.update({
        where: { id: user.id },
        data: { password: hashed },
      });
    }

    const token = this.jwtService.sign({ sub: user.id, userType: user.userType });
    return {
      token,
      userId: user.id,
      userType: user.userType,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
    };
  }
```

- [ ] **Step 3: Run server tests**

Run from `server/`:
```bash
pnpm test
```

Expected: All existing tests pass (loginByPhone signature changed but dev endpoint will be updated next).

- [ ] **Step 4: Commit**

```bash
git add server/src/modules/auth/dto/phone-login.dto.ts server/src/modules/auth/auth.service.ts
git commit -m "feat: add phone+password login with bcrypt"
```

---

### Task 3: Update auth controller

**Files:**
- Modify: `server/src/modules/auth/auth.controller.ts:1-27`

- [ ] **Step 1: Replace /login/dev with /login/phone**

In `server/src/modules/auth/auth.controller.ts`:

Replace the import of `DevLoginDto` (line 6):
```typescript
import { PhoneLoginDto } from './dto/phone-login.dto';
```

Replace the `loginDev` method (lines 20-27) with:
```typescript
  @Public()
  @Post('login/phone')
  loginByPhone(@Body() dto: PhoneLoginDto) {
    return this.authService.loginByPhone(dto.phone, dto.password);
  }
```

- [ ] **Step 2: Run server tests**

Run from `server/`:
```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add server/src/modules/auth/auth.controller.ts
git commit -m "feat: replace /login/dev with /login/phone endpoint"
```

---

### Task 4: Update app auth service

**Files:**
- Modify: `app/src/services/auth.service.ts:8-9`

- [ ] **Step 1: Update loginByPhone function**

In `app/src/services/auth.service.ts`, replace lines 8-9:

```typescript
export function loginByPhone(phone: string, password: string): Promise<LoginResponse> {
  return post<LoginResponse>('/auth/login/phone', { phone, password })
}
```

- [ ] **Step 2: Run app tests**

Run from `app/`:
```bash
pnpm test
```

Expected: Tests pass (or update any tests that mock loginByPhone to include password param).

- [ ] **Step 3: Commit**

```bash
git add app/src/services/auth.service.ts
git commit -m "feat: update loginByPhone to send password"
```

---

### Task 5: Create PhoneLoginForm component

**Files:**
- Create: `app/src/components/phone-login-form/PhoneLoginForm.tsx`

- [ ] **Step 1: Create PhoneLoginForm component**

Create `app/src/components/phone-login-form/PhoneLoginForm.tsx`:

```tsx
import { useState } from 'react'
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Input, Button } from '@nutui/nutui-react-taro'
import * as authService from '@/services/auth.service'
import type { LoginResponse } from '@/types'

interface PhoneLoginFormProps {
  onLoginSuccess: (response: LoginResponse) => void
}

export default function PhoneLoginForm({ onLoginSuccess }: PhoneLoginFormProps) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    if (!phone.trim()) {
      Taro.showToast({ title: '请输入手机号', icon: 'none' })
      return
    }
    if (password.length < 6) {
      Taro.showToast({ title: '密码至少6位', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const res = await authService.loginByPhone(phone, password)
      onLoginSuccess(res)
    } catch (e: any) {
      Taro.showToast({ title: e.message || '登录失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={{ padding: '0 20px' }}>
      <Input
        type="tel"
        placeholder="手机号"
        value={phone}
        onChange={(val: string) => setPhone(val)}
      />
      <Input
        type="password"
        placeholder="密码（至少6位）"
        value={password}
        style={{ marginTop: '12px' }}
        onChange={(val: string) => setPassword(val)}
      />
      <Button
        type="primary"
        block
        loading={loading}
        style={{ marginTop: '20px' }}
        onClick={handleLogin}
      >
        登录 / 注册
      </Button>
    </View>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add app/src/components/phone-login-form/PhoneLoginForm.tsx
git commit -m "feat: add PhoneLoginForm component"
```

---

### Task 6: Integrate PhoneLoginForm into login page

**Files:**
- Modify: `app/src/pages/profile/profile.tsx:1-156`

- [ ] **Step 1: Add PhoneLoginForm to login screen**

In `app/src/pages/profile/profile.tsx`:

Add import after line 11 (`import H5LoginForm`):
```typescript
import PhoneLoginForm from '@/components/phone-login-form/PhoneLoginForm'
```

Add a handler after `handleH5Login` (after line 84):
```typescript
  const handlePhoneLogin = (res: LoginResponse) => {
    setAuth({
      token: res.token,
      userId: res.userId,
      userType: res.userType,
      isGuest: false,
      nickname: res.nickname ?? null,
      phone: res.phone ?? null,
      avatarUrl: res.avatarUrl ?? null,
    })
    if (res.userType === UserType.Unselected) {
      setRolePopupVisible(true)
    }
  }
```

Replace the guest/no-token block (lines 139-155) with:
```tsx
  if (isGuest || !token) {
    return (
      <View className="profile-guest-only page-container">
        {isH5 ? (
          <H5LoginForm onLoginSuccess={handleH5Login} />
        ) : (
          <View>
            <Button
              type="primary"
              openType="getPhoneNumber"
              onGetPhoneNumber={handleGetPhoneNumber}
              style={{ margin: '0 20px' }}
            >
              微信手机号一键登录
            </Button>
            <View style={{ textAlign: 'center', margin: '20px 0', color: '#999' }}>
              —— 或 ——
            </View>
            <PhoneLoginForm onLoginSuccess={handlePhoneLogin} />
          </View>
        )}
        <AppTabbar current="profile" />
      </View>
    )
  }
```

- [ ] **Step 2: Build and verify**

Run from `app/`:
```bash
pnpm run build:weapp:prod
```

Expected: Build succeeds with no errors.

- [ ] **Step 3: Run app tests**

Run from `app/`:
```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/src/pages/profile/profile.tsx
git commit -m "feat: add phone+password login to mini-program login page"
```

---

### Task 7: Update H5LoginForm to use password

**Files:**
- Modify: `app/src/components/h5-login-form/H5LoginForm.tsx`

- [ ] **Step 1: Add password field to H5LoginForm**

Replace the full content of `app/src/components/h5-login-form/H5LoginForm.tsx`:

```tsx
import { useState } from 'react'
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Input, Button } from '@nutui/nutui-react-taro'
import * as authService from '@/services/auth.service'
import type { LoginResponse } from '@/types'

interface H5LoginFormProps {
  onLoginSuccess: (response: LoginResponse) => void
}

export default function H5LoginForm({ onLoginSuccess }: H5LoginFormProps) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    if (!phone.trim()) {
      Taro.showToast({ title: '请输入手机号', icon: 'none' })
      return
    }
    if (password.length < 6) {
      Taro.showToast({ title: '密码至少6位', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const res = await authService.loginByPhone(phone, password)
      onLoginSuccess(res)
    } catch (e: any) {
      Taro.showToast({ title: e.message || '登录失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={{ padding: '40px 20px' }}>
      <Input
        type="tel"
        placeholder="手机号"
        value={phone}
        onChange={(val: string) => setPhone(val)}
      />
      <Input
        type="password"
        placeholder="密码（至少6位）"
        value={password}
        style={{ marginTop: '12px' }}
        onChange={(val: string) => setPassword(val)}
      />
      <Button
        type="primary"
        block
        loading={loading}
        style={{ marginTop: '20px' }}
        onClick={handleLogin}
      >
        登录 / 注册
      </Button>
    </View>
  )
}
```

- [ ] **Step 2: Run app tests**

Run from `app/`:
```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add app/src/components/h5-login-form/H5LoginForm.tsx
git commit -m "feat: update H5LoginForm with password field"
```

---

### Task 8: Clean up old dev-login DTO

**Files:**
- Delete: `server/src/modules/auth/dto/dev-login.dto.ts`

- [ ] **Step 1: Delete old DTO file**

```bash
rm server/src/modules/auth/dto/dev-login.dto.ts
```

- [ ] **Step 2: Verify no remaining imports**

Search for any remaining references to `DevLoginDto` or `dev-login.dto`:
```bash
grep -r "dev-login\|DevLoginDto" server/src/
```

Expected: No matches found.

- [ ] **Step 3: Run server tests**

Run from `server/`:
```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add -A server/src/modules/auth/dto/
git commit -m "chore: remove deprecated dev-login DTO"
```
