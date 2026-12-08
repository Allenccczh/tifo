# P3: Multi-Team Membership + Player Residence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Introduce the N:M `PlayerProfile` ↔ `TeamProfile` membership relation (PRD V3 §2.2) with invitation-based onboarding, expose it on player / team profile pages, and add the `residenceLocation` field on `PlayerProfile` (PRD V3 §4.3 / §5.4). No changes to multi-role user system — that's handled by the existing spec at [`docs/superpowers/specs/2026-04-19-multi-role-user-design.md`](../superpowers/specs/2026-04-19-multi-role-user-design.md).

**Architecture:** New `TeamMember` join table with `status` enum (`pending` | `active`). Invitations are team-initiated (any team member can invite), accepted/rejected by the invited player. Membership surfaces on `PlayerProfile` detail (list of teams) and `TeamProfile` detail (re-uses existing members list but now reads from `TeamMember` instead of a stale text field). `PlayerProfile.residenceLocation` replaces the old `latestTeam` display priority as the required identity field on player cards. Admin panel gets a minimal membership view (extend existing player/team detail pages). Mini-program gets a simple invitation inbox and accept/reject flow.

**Tech Stack:** NestJS 10, Prisma + MySQL, Taro React + NutUI, React + Vite + Ant Design (admin).

**Depends on:** None (independent of P1/P2/P4/P5/P6).

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `server/prisma/schema.prisma` | Add `TeamMember` + `PlayerProfile.residenceLocation` |
| Create | `server/prisma/migrations/<ts>_team_member_and_residence/migration.sql` | Auto-generated |
| Create | `server/src/modules/team-member/team-member.module.ts` | Module registration |
| Create | `server/src/modules/team-member/team-member.service.ts` | Invite / accept / reject / list |
| Create | `server/src/modules/team-member/team-member.service.spec.ts` | Service unit tests |
| Create | `server/src/modules/team-member/team-member.controller.ts` | Endpoints |
| Create | `server/src/modules/team-member/team-member.controller.spec.ts` | Controller tests |
| Create | `server/src/modules/team-member/dto/invite.dto.ts` | Body DTO |
| Create | `server/src/modules/team-member/dto/respond.dto.ts` | accept/reject DTO |
| Modify | `server/src/modules/player/player.service.ts` | Include `residenceLocation` in returned profile |
| Modify | `server/src/modules/player/dto/update-player.dto.ts` | Allow editing `residenceLocation` |
| Modify | `server/src/app.module.ts` | Register `TeamMemberModule` |
| Create | `app/src/types/team-member.ts` | Shared types |
| Modify | `app/src/types/index.ts` | Re-export |
| Create | `app/src/services/team-member.service.ts` | HTTP service |
| Create | `app/src/services/team-member.service.spec.ts` | Service tests |
| Create | `app/src/pages/profile/invitations/invitations.tsx` | Invitations inbox page |
| Create | `app/src/pages/profile/invitations/invitations.config.ts` | |
| Create | `app/src/pages/profile/invitations/invitations.scss` | |
| Modify | `app/src/pages/profile/profile-grid-config.ts` | Add 邀请收件箱 entry (player only) |
| Modify | `app/src/app.config.ts` | Register invitations page |
| Modify | `app/src/pages/home/player-detail/detail.tsx` | Render 所属球队 list |
| Modify | `app/src/pages/home/team-detail/detail.tsx` | Read members from new table (if already pulls members, verify) + add 邀请球员 button for team owners |
| Create | `app/src/pages/profile/team/invite/invite.tsx` | Invite search-by-player form (team-side) |
| Create | `app/src/pages/profile/team/invite/invite.config.ts` | |
| Create | `app/src/pages/profile/team/invite/invite.scss` | |
| Modify | `app/src/pages/profile/player/edit/location/location.tsx` | Add residenceLocation field |
| Modify | `admin/src/pages/audit/players/[id].tsx` | Show residenceLocation in detail view |

---

## Phase 1 — Backend: schema + TeamMember service

### Task 1: Schema changes

- [ ] **Step 1: Add `TeamMember` model + `residenceLocation` column**

Append to `server/prisma/schema.prisma`:

```prisma
// team_member — 球员↔球队 N:M with invitation state (V3)
model TeamMember {
  id         Int       @id @default(autoincrement()) @db.UnsignedInt
  teamId     Int       @map("team_id") @db.UnsignedInt
  playerId   Int       @map("player_id") @db.UnsignedInt
  status     String    @default("pending") @db.VarChar(20)   // pending | active
  invitedBy  Int?      @map("invited_by") @db.UnsignedInt
  invitedAt  DateTime  @default(now()) @map("invited_at")
  joinedAt   DateTime? @map("joined_at")

  team       TeamProfile   @relation(fields: [teamId], references: [id])
  player     PlayerProfile @relation(fields: [playerId], references: [id])

  @@unique([teamId, playerId], map: "uk_team_member")
  @@index([playerId, status], map: "idx_team_member_player_status")
  @@index([teamId, status], map: "idx_team_member_team_status")
  @@map("team_member")
}
```

Add back-relations to `PlayerProfile` and `TeamProfile`:
- `PlayerProfile`: `teamMemberships TeamMember[]`
- `TeamProfile`: `members TeamMember[]`

Add `residenceLocation` to `PlayerProfile` (find the model around lines 60-90 in schema.prisma, add between existing location fields and audit fields):

```prisma
  residenceLocation String?   @map("residence_location") @db.VarChar(50)
```

- [ ] **Step 2: Generate migration**

```bash
pnpm exec prisma migrate dev --name team_member_and_residence
```

- [ ] **Step 3: Regenerate client + commit**

```bash
pnpm run db:generate
git add server/prisma/schema.prisma server/prisma/migrations
git commit -m "feat(server): add TeamMember + PlayerProfile.residenceLocation (PRD V3 §2.2 §5.4)"
```

---

### Task 2: Team-member DTOs

**Files:**
- Create: `server/src/modules/team-member/dto/invite.dto.ts`
- Create: `server/src/modules/team-member/dto/respond.dto.ts`

```typescript
// invite.dto.ts
import { IsInt, Min } from 'class-validator';

export class InviteDto {
  @IsInt()
  @Min(1)
  teamId!: number;

  @IsInt()
  @Min(1)
  playerId!: number;
}
```

```typescript
// respond.dto.ts
import { IsIn } from 'class-validator';

export class RespondDto {
  @IsIn(['accept', 'reject'])
  action!: 'accept' | 'reject';
}
```

Commit:

```bash
git add server/src/modules/team-member/dto
git commit -m "feat(server): add TeamMember DTOs"
```

---

### Task 3: `TeamMemberService` (TDD)

**Files:**
- Create: `server/src/modules/team-member/team-member.service.ts`
- Create: `server/src/modules/team-member/team-member.service.spec.ts`

- [ ] **Step 1: Failing tests**

```typescript
import { Test } from '@nestjs/testing';
import { TeamMemberService } from './team-member.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('TeamMemberService', () => {
  let service: TeamMemberService;
  const prisma = {
    teamProfile: { findUnique: jest.fn() },
    playerProfile: { findUnique: jest.fn() },
    teamMember: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        TeamMemberService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(TeamMemberService);
  });

  describe('invite', () => {
    it('creates a pending TeamMember when inviter belongs to team and no prior record', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.findUnique.mockResolvedValue(null);
      // any existing active membership of this inviter on team 3
      prisma.teamMember.findMany.mockResolvedValue([{ teamId: 3, playerId: 1, status: 'active' }]);
      prisma.teamMember.create.mockResolvedValue({ id: 1 });

      await service.invite(42, { teamId: 3, playerId: 7 } as any);

      expect(prisma.teamMember.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          teamId: 3,
          playerId: 7,
          status: 'pending',
          invitedBy: 42,
        }),
      });
    });

    it('rejects when inviter is not a team member and not the team owner', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 999 });  // different owner
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.findMany.mockResolvedValue([]);  // no active memberships

      await expect(
        service.invite(42, { teamId: 3, playerId: 7 } as any),
      ).rejects.toThrow('Not authorized');
    });

    it('rejects when invitation / membership already exists', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.findUnique.mockResolvedValue({ id: 1, status: 'active' });

      await expect(
        service.invite(42, { teamId: 3, playerId: 7 } as any),
      ).rejects.toThrow('Already member or invited');
    });
  });

  describe('respond', () => {
    it('activates on accept', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'pending',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.update.mockResolvedValue({ id: 1, status: 'active' });

      await service.respond(99, 1, { action: 'accept' } as any);

      expect(prisma.teamMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('deletes invitation on reject', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'pending',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.delete.mockResolvedValue({ id: 1 });

      await service.respond(99, 1, { action: 'reject' } as any);

      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('rejects when caller is not the invited player', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'pending',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 8, userId: 42 });  // different player

      await expect(
        service.respond(42, 1, { action: 'accept' } as any),
      ).rejects.toThrow('Not authorized');
    });
  });

  describe('listMyInvitations', () => {
    it('returns pending invitations for the caller', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamMember.findMany.mockResolvedValue([{ id: 1 }]);

      const result = await service.listMyInvitations(42);

      expect(prisma.teamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7, status: 'pending' },
        }),
      );
      expect(result.items).toEqual([{ id: 1 }]);
    });
  });

  describe('listTeamsForPlayer', () => {
    it('returns active memberships for a player', async () => {
      prisma.teamMember.findMany.mockResolvedValue([{ id: 1, teamId: 3 }]);

      const result = await service.listTeamsForPlayer(7);

      expect(prisma.teamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7, status: 'active' },
        }),
      );
      expect(result.items).toEqual([{ id: 1, teamId: 3 }]);
    });
  });

  describe('leave', () => {
    it('lets a player leave a team', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'active',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamMember.delete.mockResolvedValue({ id: 1 });

      await service.leave(42, 1);

      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });

  describe('removeMember', () => {
    it('lets a team owner remove a member', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'active',
      });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.teamMember.findMany.mockResolvedValue([]);  // not also a peer member
      prisma.teamMember.delete.mockResolvedValue({ id: 1 });

      await service.removeMember(42, 1);

      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });
});
```

- [ ] **Step 2: Run to fail**

```bash
pnpm test team-member.service
```

- [ ] **Step 3: Implement**

```typescript
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InviteDto } from './dto/invite.dto';
import { RespondDto } from './dto/respond.dto';

@Injectable()
export class TeamMemberService {
  constructor(private prisma: PrismaService) {}

  private async userCanInviteToTeam(userId: number, teamId: number) {
    const team = await this.prisma.teamProfile.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');

    // Owner always can invite
    if (team.userId === userId) return true;

    // Any active member can invite (PRD V3 §2.3 — uniform perms)
    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer) return false;
    const mine = await this.prisma.teamMember.findMany({
      where: { teamId, playerId: callerPlayer.id, status: 'active' },
    });
    return mine.length > 0;
  }

  async invite(userId: number, dto: InviteDto) {
    const authorized = await this.userCanInviteToTeam(userId, dto.teamId);
    if (!authorized) throw new ForbiddenException('Not authorized');

    const player = await this.prisma.playerProfile.findUnique({
      where: { id: dto.playerId },
    });
    if (!player) throw new NotFoundException('Player not found');

    const existing = await this.prisma.teamMember.findUnique({
      where: { teamId_playerId: { teamId: dto.teamId, playerId: dto.playerId } } as any,
    });
    if (existing) throw new BadRequestException('Already member or invited');

    return this.prisma.teamMember.create({
      data: {
        teamId: dto.teamId,
        playerId: dto.playerId,
        status: 'pending',
        invitedBy: userId,
      },
    });
  }

  async respond(userId: number, membershipId: number, dto: RespondDto) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Invitation not found');
    if (m.status !== 'pending') throw new BadRequestException('Invitation no longer pending');

    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer || callerPlayer.id !== m.playerId) {
      throw new ForbiddenException('Not authorized');
    }

    if (dto.action === 'accept') {
      return this.prisma.teamMember.update({
        where: { id: membershipId },
        data: { status: 'active', joinedAt: new Date() },
      });
    } else {
      await this.prisma.teamMember.delete({ where: { id: membershipId } });
      return { ok: true };
    }
  }

  async leave(userId: number, membershipId: number) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Membership not found');

    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer || callerPlayer.id !== m.playerId) {
      throw new ForbiddenException('Not authorized');
    }

    await this.prisma.teamMember.delete({ where: { id: membershipId } });
    return { ok: true };
  }

  async removeMember(userId: number, membershipId: number) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Membership not found');

    const authorized = await this.userCanInviteToTeam(userId, m.teamId);
    if (!authorized) throw new ForbiddenException('Not authorized');

    await this.prisma.teamMember.delete({ where: { id: membershipId } });
    return { ok: true };
  }

  async listMyInvitations(userId: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) return { items: [], total: 0 };

    const items = await this.prisma.teamMember.findMany({
      where: { playerId: player.id, status: 'pending' },
      include: {
        team: { select: { id: true, teamName: true, teamShortName: true } },
      },
      orderBy: { invitedAt: 'desc' },
    });

    return { items, total: items.length };
  }

  async listTeamsForPlayer(playerId: number) {
    const items = await this.prisma.teamMember.findMany({
      where: { playerId, status: 'active' },
      include: {
        team: { select: { id: true, teamName: true, teamShortName: true } },
      },
      orderBy: { joinedAt: 'desc' },
    });
    return { items, total: items.length };
  }

  async listMembersForTeam(teamId: number) {
    const items = await this.prisma.teamMember.findMany({
      where: { teamId, status: 'active' },
      include: {
        player: {
          select: {
            id: true, userId: true, realName: true, residenceLocation: true,
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });
    return { items, total: items.length };
  }
}
```

- [ ] **Step 4: Tests pass + commit**

```bash
pnpm test team-member.service
git add server/src/modules/team-member/team-member.service.ts server/src/modules/team-member/team-member.service.spec.ts
git commit -m "feat(server): add TeamMemberService (invite/respond/leave/remove/list)"
```

---

### Task 4: `TeamMemberController`

**Files:**
- Create: `server/src/modules/team-member/team-member.controller.ts`
- Create: `server/src/modules/team-member/team-member.controller.spec.ts`

```typescript
import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put,
} from '@nestjs/common';
import { TeamMemberService } from './team-member.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { InviteDto } from './dto/invite.dto';
import { RespondDto } from './dto/respond.dto';

@Controller('team-members')
export class TeamMemberController {
  constructor(private readonly service: TeamMemberService) {}

  @Post('invite')
  invite(@CurrentUser() user: { id: number }, @Body() dto: InviteDto) {
    return this.service.invite(user.id, dto);
  }

  @Put(':id/respond')
  respond(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondDto,
  ) {
    return this.service.respond(user.id, id, dto);
  }

  @Delete(':id/leave')
  leave(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.service.leave(user.id, id);
  }

  @Delete(':id/remove')
  remove(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.service.removeMember(user.id, id);
  }

  @Get('invitations/mine')
  invitationsMine(@CurrentUser() user: { id: number }) {
    return this.service.listMyInvitations(user.id);
  }

  @Public()
  @Get('by-player/:playerId')
  byPlayer(@Param('playerId', ParseIntPipe) playerId: number) {
    return this.service.listTeamsForPlayer(playerId);
  }

  @Public()
  @Get('by-team/:teamId')
  byTeam(@Param('teamId', ParseIntPipe) teamId: number) {
    return this.service.listMembersForTeam(teamId);
  }
}
```

Spec: simple delegation tests for each endpoint (6 delegation tests). Follow the Task 4 controller spec pattern in P1.

Commit:

```bash
git add server/src/modules/team-member
git commit -m "feat(server): add TeamMemberController"
```

---

### Task 5: Module wiring + residence field

**Files:**
- Create: `server/src/modules/team-member/team-member.module.ts`
- Modify: `server/src/app.module.ts`
- Modify: `server/src/modules/player/player.service.ts`
- Modify: `server/src/modules/player/dto/update-player.dto.ts`

- [ ] **Step 1: Module**

```typescript
import { Module } from '@nestjs/common';
import { TeamMemberController } from './team-member.controller';
import { TeamMemberService } from './team-member.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TeamMemberController],
  providers: [TeamMemberService],
  exports: [TeamMemberService],
})
export class TeamMemberModule {}
```

- [ ] **Step 2: Register in `app.module.ts`**

- [ ] **Step 3: Include `residenceLocation` in player responses**

Find `player.service.ts`'s profile-read methods (getMine, getById). `residenceLocation` is a scalar column and is auto-included when Prisma selects all columns. If the service uses explicit `select`, add it there.

- [ ] **Step 4: Allow editing via `UpdatePlayerDto`**

In `server/src/modules/player/dto/update-player.dto.ts`, add:

```typescript
  @IsOptional()
  @IsString()
  @MaxLength(50)
  residenceLocation?: string;
```

- [ ] **Step 5: Build + full test**

```bash
pnpm run build
pnpm test
```

- [ ] **Step 6: Commit**

```bash
git add server/src/modules/team-member/team-member.module.ts server/src/app.module.ts server/src/modules/player/player.service.ts server/src/modules/player/dto/update-player.dto.ts
git commit -m "feat(server): wire TeamMemberModule + player residence field"
```

---

## Phase 2 — App: types, service, invitations page

### Task 6: App types + service

**Files:**
- Create: `app/src/types/team-member.ts`
- Modify: `app/src/types/index.ts`
- Create: `app/src/services/team-member.service.ts`
- Create: `app/src/services/team-member.service.spec.ts`

Types:

```typescript
export interface TeamMember {
  id: number
  teamId: number
  playerId: number
  status: 'pending' | 'active'
  invitedBy: number | null
  invitedAt: string
  joinedAt: string | null
  team?: { id: number; teamName: string; teamShortName?: string }
  player?: { id: number; userId: number; realName?: string; residenceLocation?: string }
}
```

Service:

```typescript
import { get, post, put, del } from '@/utils/request'
import type { TeamMember } from '@/types'

export function invitePlayer(teamId: number, playerId: number) {
  return post<TeamMember>('/team-members/invite', { teamId, playerId })
}

export function respondInvitation(id: number, action: 'accept' | 'reject') {
  return put<TeamMember>(`/team-members/${id}/respond`, { action })
}

export function leaveTeam(id: number) {
  return del<{ ok: boolean }>(`/team-members/${id}/leave`)
}

export function removeMember(id: number) {
  return del<{ ok: boolean }>(`/team-members/${id}/remove`)
}

export function getMyInvitations() {
  return get<{ items: TeamMember[]; total: number }>('/team-members/invitations/mine')
}

export function getTeamsForPlayer(playerId: number) {
  return get<{ items: TeamMember[]; total: number }>(`/team-members/by-player/${playerId}`)
}

export function getMembersForTeam(teamId: number) {
  return get<{ items: TeamMember[]; total: number }>(`/team-members/by-team/${teamId}`)
}
```

Verify `del` exists in `app/src/utils/request.ts`. If not, add it (delete wrapper).

Spec: basic URL-shape tests (7 assertions).

Commit:

```bash
git add app/src/types/team-member.ts app/src/types/index.ts app/src/services/team-member.service.ts app/src/services/team-member.service.spec.ts
git commit -m "feat(app): add TeamMember types + service"
```

---

### Task 7: Invitations inbox page

**Files:**
- Create: `app/src/pages/profile/invitations/invitations.tsx`
- Create: `app/src/pages/profile/invitations/invitations.config.ts`
- Create: `app/src/pages/profile/invitations/invitations.scss`
- Modify: `app/src/app.config.ts`
- Modify: `app/src/pages/profile/profile-grid-config.ts`

Page content: list pending invitations, accept / reject buttons on each row.

```tsx
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Button, Empty } from '@nutui/nutui-react-taro'
import { getMyInvitations, respondInvitation } from '@/services/team-member.service'
import { useGuestGuard } from '@/utils/guestGuard'
import type { TeamMember } from '@/types'
import './invitations.scss'

export default function InvitationsPage() {
  const [items, setItems] = useState<TeamMember[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  const load = async () => {
    const { items } = await getMyInvitations()
    setItems(items)
    setLoaded(true)
  }

  useLoad(async () => {
    if (await checkGuest()) return
    await load()
  })

  const handleRespond = async (m: TeamMember, action: 'accept' | 'reject') => {
    try {
      await respondInvitation(m.id, action)
      Taro.showToast({ title: action === 'accept' ? '已加入' : '已拒绝', icon: 'success' })
      await load()
    } catch (err: any) {
      Taro.showToast({ title: err.message ?? '操作失败', icon: 'none' })
    }
  }

  if (!loaded) return <View className='invitations__loading'>加载中…</View>

  if (items.length === 0) {
    return <View className='invitations'><Empty title='暂无邀请' /></View>
  }

  return (
    <View className='invitations'>
      {items.map((m) => (
        <View key={m.id} className='invitations__row'>
          <View className='invitations__main'>
            <Text className='invitations__title'>{m.team?.teamName}</Text>
            <Text className='invitations__hint'>邀请你加入球队</Text>
          </View>
          <View className='invitations__actions'>
            <Button size='small' type='primary' onClick={() => handleRespond(m, 'accept')}>接受</Button>
            <Button size='small' onClick={() => handleRespond(m, 'reject')}>拒绝</Button>
          </View>
        </View>
      ))}
    </View>
  )
}
```

Config: `navigationBarTitleText: '球队邀请'`.

Styles: simple row layout (mirror `applications.scss` in P2).

App config: register subpackage under `pages/profile/invitations`.

Profile grid: add entry for player grid:

```typescript
  { key: 'invitations', label: '球队邀请', icon: IconBell, action: 'navigate', url: '/pages/profile/invitations/invitations' },
```

Commit:

```bash
git add app/src/pages/profile/invitations app/src/app.config.ts app/src/pages/profile/profile-grid-config.ts
git commit -m "feat(app): add invitations inbox"
```

---

### Task 8: Team-side invite form

**Files:**
- Create: `app/src/pages/profile/team/invite/invite.tsx`
- Create: `app/src/pages/profile/team/invite/invite.config.ts`
- Create: `app/src/pages/profile/team/invite/invite.scss`
- Modify: `app/src/app.config.ts`
- Modify: `app/src/pages/profile/profile-grid-config.ts`

Simple form: input a `playerId` (or search by phone/nickname in a later iteration — MVP takes raw id), submit:

```tsx
import { useState } from 'react'
import { View, Input } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Form, Button, Toast } from '@nutui/nutui-react-taro'
import { invitePlayer } from '@/services/team-member.service'
import { getMyTeam } from '@/services/team.service'
import { useGuestGuard } from '@/utils/guestGuard'
import './invite.scss'

export default function InvitePage() {
  const [form] = Form.useForm()
  const [teamId, setTeamId] = useState<number | null>(null)
  const { checkGuest } = useGuestGuard()

  useLoad(async () => {
    if (await checkGuest()) return
    const mine = await getMyTeam()
    setTeamId(mine?.id ?? null)
  })

  const onFinish = async (values: { playerId: string }) => {
    if (!teamId) {
      Taro.showToast({ title: '未找到球队', icon: 'none' })
      return
    }
    const playerId = Number(values.playerId)
    if (!Number.isFinite(playerId) || playerId < 1) {
      Taro.showToast({ title: '球员 ID 无效', icon: 'none' })
      return
    }
    try {
      await invitePlayer(teamId, playerId)
      Taro.showToast({ title: '已发送邀请', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 800)
    } catch (err: any) {
      Taro.showToast({ title: err.message ?? '邀请失败', icon: 'none' })
    }
  }

  return (
    <View className='invite'>
      <Form form={form} onFinish={onFinish} labelPosition='top'>
        <Form.Item label='球员 ID' name='playerId' rules={[{ required: true }]}>
          <Input type='number' placeholder='输入球员档案 ID' />
        </Form.Item>
        <Button type='primary' block nativeType='submit'>邀请</Button>
      </Form>
    </View>
  )
}
```

Register page subpackage + add team-grid entry `邀请球员`.

Commit:

```bash
git add app/src/pages/profile/team/invite app/src/app.config.ts app/src/pages/profile/profile-grid-config.ts
git commit -m "feat(app): add team invite page"
```

---

### Task 9: Surface membership on player + team detail pages

**Files:**
- Modify: `app/src/pages/home/player-detail/detail.tsx`
- Modify: `app/src/pages/home/team-detail/detail.tsx`

- [ ] **Player detail**: call `getTeamsForPlayer(playerId)` on load and render a section "所属球队" with a horizontal list of team chips.
- [ ] **Team detail**: call `getMembersForTeam(teamId)` on load and render a members list with `realName` + `residenceLocation` in each row. If team owner viewing, show a 移除 button per row that calls `removeMember(membershipId)`.

Implementation details follow the existing style conventions of these pages. No semicolons, single quotes.

Commit:

```bash
git add app/src/pages/home/player-detail/detail.tsx app/src/pages/home/team-detail/detail.tsx
git commit -m "feat(app): render team memberships on player + team detail"
```

---

### Task 10: Residence field in player edit form

**Files:**
- Modify: `app/src/pages/profile/player/edit/location/location.tsx`

Add a new `Form.Item` for `residenceLocation`, using the same `Address` picker (or a simpler province/city `RegionPicker`) as the team form uses. Wire into the existing update flow (should already POST the full profile including this new field once DTO supports it).

Commit:

```bash
git add app/src/pages/profile/player/edit/location/location.tsx
git commit -m "feat(app): add residenceLocation to player location edit page"
```

---

## Phase 3 — Admin surface

### Task 11: Show residence in admin player detail

**Files:**
- Modify: `admin/src/pages/audit/players/[id].tsx`

Add a `ProDescriptions` field for `residenceLocation` (use existing admin detail structure). No CRUD for membership at admin level in V3 MVP — defer.

Commit:

```bash
git add admin/src/pages/audit/players/[id].tsx
git commit -m "feat(admin): show residenceLocation in player detail"
```

---

## Phase 4 — Validation

### Task 12: Full build + test + PRD status

```bash
cd server && pnpm test && pnpm run build
cd admin && pnpm test:run && pnpm build
cd app && pnpm test && pnpm run build:weapp
```

Update `docs/product/prd-v3.md` 实施进度 entry for P3.

```bash
git add docs/product/prd-v3.md
git commit -m "docs(prd): mark P3 multi-team membership as implemented"
```

---

## Deferred

- Search-by-phone / nickname in invite form (MVP takes raw playerId)
- Notification push when player receives invitation
- Member role tiers (队长/教练/…) — Follow-up per PRD §2.3
- 申请制 (player requests to join team) — Follow-up per PRD §2.2
- Admin CRUD for memberships
