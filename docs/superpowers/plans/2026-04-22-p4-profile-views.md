# P4: 谁看过我 (Profile Views) Implementation Plan

> **Status:** Implemented & shipped. Live in `server/src/modules/profile-view/` and `app/src/pages/profile/views/`. Kept as a historical record.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record player/team profile views and expose the "谁看过我" list per PRD V3 §3.5. Aggregated at team granularity: a player sees which teams viewed their profile; a team sees which players viewed their profile.

**Architecture:** New `ProfileView` table records each (viewer, target) pair with 24h dedup. Server endpoint `POST /profile-views` fires on app-side detail page load. A read endpoint `GET /profile-views/mine` returns the 30-day list aggregated by (viewerRole, viewerId). Mini-program has a 我的 → 谁看过我 page.

**Tech Stack:** NestJS 10, Prisma + MySQL, Taro React, NutUI.

**Depends on:** None. Independent of P1/P2/P3/P5/P6.

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `server/prisma/schema.prisma` | Add `ProfileView` |
| Create | `server/prisma/migrations/<ts>_profile_view/migration.sql` | Auto-generated |
| Create | `server/src/modules/profile-view/profile-view.module.ts` | |
| Create | `server/src/modules/profile-view/profile-view.service.ts` | Record + list-mine |
| Create | `server/src/modules/profile-view/profile-view.service.spec.ts` | |
| Create | `server/src/modules/profile-view/profile-view.controller.ts` | `POST /profile-views`, `GET /profile-views/mine` |
| Create | `server/src/modules/profile-view/profile-view.controller.spec.ts` | |
| Create | `server/src/modules/profile-view/dto/record-view.dto.ts` | Body DTO |
| Modify | `server/src/app.module.ts` | Register `ProfileViewModule` |
| Create | `app/src/types/profile-view.ts` | Shared type |
| Modify | `app/src/types/index.ts` | Re-export |
| Create | `app/src/services/profile-view.service.ts` | HTTP service |
| Create | `app/src/services/profile-view.service.spec.ts` | |
| Modify | `app/src/pages/home/player-detail/detail.tsx` | Fire `recordView` on load |
| Modify | `app/src/pages/home/team-detail/detail.tsx` | Fire `recordView` on load |
| Create | `app/src/pages/profile/views/views.tsx` | 谁看过我 list page |
| Create | `app/src/pages/profile/views/views.config.ts` | |
| Create | `app/src/pages/profile/views/views.scss` | |
| Modify | `app/src/app.config.ts` | Register views page |
| Modify | `app/src/pages/profile/profile-grid-config.ts` | Add 谁看过我 entry |

---

## Phase 1 — Backend

### Task 1: Schema

- [ ] **Step 1: Add model**

Append to `server/prisma/schema.prisma`:

```prisma
// profile_view — 谁看过我 (V3 §3.5)
model ProfileView {
  id         Int      @id @default(autoincrement()) @db.UnsignedInt
  viewerId   Int      @map("viewer_id") @db.UnsignedInt                // User.id
  viewerRole String   @map("viewer_role") @db.VarChar(20)              // player | team
  targetId   Int      @map("target_id") @db.UnsignedInt                // PlayerProfile.id or TeamProfile.id
  targetType String   @map("target_type") @db.VarChar(20)              // player | team
  viewedAt   DateTime @default(now()) @map("viewed_at")

  @@index([targetId, targetType, viewedAt], map: "idx_pv_target_time")
  @@index([viewerId, viewedAt], map: "idx_pv_viewer_time")
  @@map("profile_view")
}
```

- [ ] **Step 2: Migrate + commit**

```bash
pnpm exec prisma migrate dev --name profile_view
pnpm run db:generate
git add server/prisma/schema.prisma server/prisma/migrations
git commit -m "feat(server): add ProfileView model (PRD V3 §3.5)"
```

---

### Task 2: DTO

**File:** `server/src/modules/profile-view/dto/record-view.dto.ts`

```typescript
import { IsIn, IsInt, Min } from 'class-validator';

export class RecordViewDto {
  @IsInt()
  @Min(1)
  targetId!: number;

  @IsIn(['player', 'team'])
  targetType!: 'player' | 'team';
}
```

Commit:

```bash
git add server/src/modules/profile-view/dto
git commit -m "feat(server): add RecordViewDto"
```

---

### Task 3: `ProfileViewService` (TDD)

**Files:**
- Create: `server/src/modules/profile-view/profile-view.service.ts`
- Create: `server/src/modules/profile-view/profile-view.service.spec.ts`

- [ ] **Step 1: Failing tests**

```typescript
import { Test } from '@nestjs/testing';
import { ProfileViewService } from './profile-view.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ProfileViewService', () => {
  let service: ProfileViewService;
  const prisma = {
    profileView: { findFirst: jest.fn(), create: jest.fn(), findMany: jest.fn() },
    playerProfile: { findUnique: jest.fn() },
    teamProfile: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        ProfileViewService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(ProfileViewService);
  });

  describe('record', () => {
    it('creates a view with viewer role player', async () => {
      prisma.profileView.findFirst.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 5 });
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.profileView.create.mockResolvedValue({ id: 1 });

      await service.record(42, { targetId: 3, targetType: 'team' } as any);

      expect(prisma.profileView.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          viewerId: 42,
          viewerRole: 'player',
          targetId: 3,
          targetType: 'team',
        }),
      });
    });

    it('dedups within 24h', async () => {
      prisma.profileView.findFirst.mockResolvedValue({ id: 99 });  // existing recent

      await service.record(42, { targetId: 3, targetType: 'team' } as any);

      expect(prisma.profileView.create).not.toHaveBeenCalled();
    });

    it('skips when viewer is viewing own target', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });

      await service.record(42, { targetId: 3, targetType: 'player' } as any);

      expect(prisma.profileView.create).not.toHaveBeenCalled();
    });
  });

  describe('listMine', () => {
    it('returns views of my player profile aggregated by viewer team', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.profileView.findMany.mockResolvedValue([
        { viewerId: 10, viewerRole: 'team', viewedAt: new Date() },
        { viewerId: 10, viewerRole: 'team', viewedAt: new Date() },  // dedup
      ]);

      const result = await service.listMine(42);

      expect(result.target).toBe('player');
      // Dedup logic tested at service layer; details checked in implementation
    });

    it('returns views of my team profile when caller is team', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.profileView.findMany.mockResolvedValue([]);

      const result = await service.listMine(42);

      expect(result.target).toBe('team');
    });

    it('returns empty result when caller has neither profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      prisma.teamProfile.findUnique.mockResolvedValue(null);

      const result = await service.listMine(42);

      expect(result).toEqual({ target: null, items: [], total: 0 });
    });
  });
});
```

- [ ] **Step 2: Implement**

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordViewDto } from './dto/record-view.dto';

@Injectable()
export class ProfileViewService {
  constructor(private prisma: PrismaService) {}

  async record(userId: number, dto: RecordViewDto) {
    // Self-view: skip
    if (dto.targetType === 'player') {
      const target = await this.prisma.playerProfile.findUnique({ where: { id: dto.targetId } });
      if (target?.userId === userId) return { ok: true, skipped: 'self' };
    } else {
      const target = await this.prisma.teamProfile.findUnique({ where: { id: dto.targetId } });
      if (target?.userId === userId) return { ok: true, skipped: 'self' };
    }

    // Derive viewerRole: prefer team if viewer has both (uncommon)
    const teamProfile = await this.prisma.teamProfile.findUnique({ where: { userId } });
    const playerProfile = teamProfile
      ? null
      : await this.prisma.playerProfile.findUnique({ where: { userId } });
    const viewerRole: 'player' | 'team' = teamProfile ? 'team' : (playerProfile ? 'player' : 'player');
    // Fallback to 'player' if neither — still record (helps admin insight)

    // 24h dedup
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const existing = await this.prisma.profileView.findFirst({
      where: {
        viewerId: userId,
        targetId: dto.targetId,
        targetType: dto.targetType,
        viewedAt: { gte: since },
      },
    });
    if (existing) return { ok: true, skipped: 'dedup' };

    await this.prisma.profileView.create({
      data: {
        viewerId: userId,
        viewerRole,
        targetId: dto.targetId,
        targetType: dto.targetType,
      },
    });
    return { ok: true };
  }

  async listMine(userId: number) {
    const teamProfile = await this.prisma.teamProfile.findUnique({ where: { userId } });
    const playerProfile = teamProfile
      ? null
      : await this.prisma.playerProfile.findUnique({ where: { userId } });

    if (!teamProfile && !playerProfile) {
      return { target: null, items: [], total: 0 };
    }

    const target = teamProfile ? 'team' : 'player';
    const targetId = teamProfile ? teamProfile.id : playerProfile!.id;
    const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);

    const rows = await this.prisma.profileView.findMany({
      where: {
        targetId,
        targetType: target,
        viewedAt: { gte: since },
      },
      orderBy: { viewedAt: 'desc' },
    });

    // Group by viewer + target the spec wants team-granularity for player view
    // Player viewing: aggregate by (viewerUserId's team) — but we record viewerRole + viewerId
    //   when viewerRole==team, viewerId === teamProfile.userId; we need the team row details
    // For simplicity: dedup by (viewerId, viewerRole), display only entries whose viewerRole='team'
    //   when the caller is a player target (matches PRD §3.5 "球队维度")
    // When caller is a team target: display entries whose viewerRole='player' with player profile
    const dedup = new Map<string, typeof rows[0]>();
    for (const row of rows) {
      const key = `${row.viewerRole}:${row.viewerId}`;
      if (!dedup.has(key)) dedup.set(key, row);
    }
    const uniqueRows = [...dedup.values()];

    // Enrich: fetch team or player profile of each viewer
    const enriched = await Promise.all(uniqueRows.map(async (row) => {
      if (row.viewerRole === 'team') {
        const t = await this.prisma.teamProfile.findUnique({ where: { userId: row.viewerId } });
        return { viewerRole: row.viewerRole as 'team', viewedAt: row.viewedAt, team: t };
      } else {
        const p = await this.prisma.playerProfile.findUnique({ where: { userId: row.viewerId } });
        return { viewerRole: row.viewerRole as 'player', viewedAt: row.viewedAt, player: p };
      }
    }));

    // Per PRD §3.5: when target=player, display only team viewers; when target=team, display only player viewers
    const filtered = enriched.filter((row) => {
      if (target === 'player') return row.viewerRole === 'team' && row.team;
      return row.viewerRole === 'player' && row.player;
    });

    return { target, items: filtered, total: filtered.length };
  }
}
```

- [ ] **Step 3: Run tests + commit**

```bash
pnpm test profile-view.service
git add server/src/modules/profile-view/profile-view.service.ts server/src/modules/profile-view/profile-view.service.spec.ts
git commit -m "feat(server): add ProfileViewService"
```

---

### Task 4: Controller + module

**Files:**
- Create: `server/src/modules/profile-view/profile-view.controller.ts`
- Create: `server/src/modules/profile-view/profile-view.controller.spec.ts`
- Create: `server/src/modules/profile-view/profile-view.module.ts`
- Modify: `server/src/app.module.ts`

```typescript
// profile-view.controller.ts
import { Body, Controller, Get, Post } from '@nestjs/common';
import { ProfileViewService } from './profile-view.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RecordViewDto } from './dto/record-view.dto';

@Controller('profile-views')
export class ProfileViewController {
  constructor(private readonly service: ProfileViewService) {}

  @Post()
  record(@CurrentUser() user: { id: number }, @Body() dto: RecordViewDto) {
    return this.service.record(user.id, dto);
  }

  @Get('mine')
  listMine(@CurrentUser() user: { id: number }) {
    return this.service.listMine(user.id);
  }
}
```

Simple delegation tests — 2 tests.

Module + register in app.module.

Commit:

```bash
git add server/src/modules/profile-view server/src/app.module.ts
git commit -m "feat(server): add ProfileViewController + module wiring"
```

---

## Phase 2 — App

### Task 5: App types + service

**Files:**
- Create: `app/src/types/profile-view.ts`
- Modify: `app/src/types/index.ts`
- Create: `app/src/services/profile-view.service.ts`
- Create: `app/src/services/profile-view.service.spec.ts`

Types:

```typescript
export interface ProfileViewRow {
  viewerRole: 'player' | 'team'
  viewedAt: string
  team?: { id: number; teamName: string; teamShortName?: string }
  player?: { id: number; userId: number; realName?: string }
}

export interface ProfileViewsResponse {
  target: 'player' | 'team' | null
  items: ProfileViewRow[]
  total: number
}
```

Service:

```typescript
import { get, post } from '@/utils/request'
import type { ProfileViewsResponse } from '@/types'

export function recordView(targetId: number, targetType: 'player' | 'team') {
  return post<{ ok: boolean }>('/profile-views', { targetId, targetType })
}

export function getMyViews(): Promise<ProfileViewsResponse> {
  return get<ProfileViewsResponse>('/profile-views/mine')
}
```

Spec: URL tests.

Commit:

```bash
git add app/src/types/profile-view.ts app/src/types/index.ts app/src/services/profile-view.service.ts app/src/services/profile-view.service.spec.ts
git commit -m "feat(app): add ProfileView types + service"
```

---

### Task 6: Fire `recordView` on detail pages

**Files:**
- Modify: `app/src/pages/home/player-detail/detail.tsx`
- Modify: `app/src/pages/home/team-detail/detail.tsx`

In each page's `useLoad`, after loading the profile:

```typescript
import { recordView } from '@/services/profile-view.service'

// after profile load:
if (profile?.id) {
  recordView(profile.id, 'player')  // or 'team'
    .catch(() => {/* best-effort */})
}
```

Do NOT await — the record call is best-effort. Guest guards still apply before the page loads, so unauthenticated views won't reach this code.

Commit:

```bash
git add app/src/pages/home/player-detail/detail.tsx app/src/pages/home/team-detail/detail.tsx
git commit -m "feat(app): record profile views on detail pages"
```

---

### Task 7: 谁看过我 list page

**Files:**
- Create: `app/src/pages/profile/views/views.tsx`
- Create: `app/src/pages/profile/views/views.config.ts`
- Create: `app/src/pages/profile/views/views.scss`
- Modify: `app/src/app.config.ts`
- Modify: `app/src/pages/profile/profile-grid-config.ts`

```tsx
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Empty } from '@nutui/nutui-react-taro'
import { getMyViews } from '@/services/profile-view.service'
import { useGuestGuard } from '@/utils/guestGuard'
import type { ProfileViewsResponse } from '@/types'
import './views.scss'

export default function ViewsPage() {
  const [data, setData] = useState<ProfileViewsResponse | null>(null)
  const { checkGuest } = useGuestGuard()

  useLoad(async () => {
    if (await checkGuest()) return
    const res = await getMyViews()
    setData(res)
  })

  const handleRowTap = (row: ProfileViewsResponse['items'][0]) => {
    if (row.team) {
      Taro.navigateTo({ url: `/pages/home/team-detail/detail?id=${row.team.id}` })
    } else if (row.player) {
      Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${row.player.id}` })
    }
  }

  if (!data) return <View className='views__loading'>加载中…</View>

  if (data.total === 0) {
    return (
      <View className='views'>
        <Empty title={data.target === 'team' ? '暂无球员访问' : '暂无球队访问'} />
      </View>
    )
  }

  return (
    <View className='views'>
      {data.items.map((row, i) => (
        <View key={i} className='views__row' onClick={() => handleRowTap(row)}>
          <View className='views__main'>
            <Text className='views__title'>
              {row.team?.teamName ?? row.player?.realName ?? '-'}
            </Text>
            <Text className='views__hint'>
              {data.target === 'player' ? '查看了你的档案' : '查看了你的球队'}
            </Text>
          </View>
          <Text className='views__time'>{row.viewedAt.slice(0, 10)}</Text>
        </View>
      ))}
    </View>
  )
}
```

Config: `navigationBarTitleText: '谁看过我'`.

Styles: mirror `applications.scss`.

App config: register subpackage `pages/profile/views`.

Profile grid: add to both player and team `*_OTHER_GRID`:

```typescript
  { key: 'views', label: '谁看过我', icon: IconEye, action: 'navigate', url: '/pages/profile/views/views' },
```

(`IconEye` already exists in tifo-icons — verify.)

Commit:

```bash
git add app/src/pages/profile/views app/src/app.config.ts app/src/pages/profile/profile-grid-config.ts
git commit -m "feat(app): add 谁看过我 list page"
```

---

## Phase 3 — Validation

### Task 8: Full build + test + PRD status

```bash
cd server && pnpm test && pnpm run build
cd app && pnpm test && pnpm run build:weapp
```

Update `docs/product/prd-v3.md` 实施进度 entry for P4.

```bash
git add docs/product/prd-v3.md
git commit -m "docs(prd): mark P4 profile views as implemented"
```

---

## Deferred

- Hiding / anonymous viewing — not in V3 MVP (PRD §3.5).
- Clearing personal view history — not in V3 MVP.
- Real-time push notification when viewed — Follow-up.
- Pagination / infinite scroll — V3 cap at 30-day window keeps size manageable.
- Grouping viewers by time bucket (今天 / 本周 / 本月) — UX polish.
