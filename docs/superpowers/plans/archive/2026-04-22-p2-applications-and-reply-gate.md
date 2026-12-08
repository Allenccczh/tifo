# P2: Applications + First-Reply Gate Implementation Plan

> **Status:** Superseded / archived. The Applications + first-reply-gate mechanics shipped, but the chat **transport** described here (Tencent IM with a `beforeSendMsg` webhook) was replaced by a self-hosted WebSocket gateway at `/ws/chat` (`server/src/modules/chat/chat.gateway.ts`). The first-reply gate is now enforced server-side in the chat module rather than via an IM callback. Read this plan for historical intent only; see `docs/architecture.md` and `docs/api.md` for the current chat design.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the V3 chat-adjacent mechanics on top of Tencent IM — first-reply gate via beforeSendMsg Webhook, one-click resume submission via Tencent IM Custom Elem (状态图 or 完整档案链接), `Application` record per submission with optional `jobId` passthrough from job detail's 联系 button, and a 我的 → 投递 list. Covers PRD V3 §3.3, §3.4, §4.2 (the 投递 region).

**Architecture:** Keep Tencent IM as the message transport (decision in [prd-v3.md §3.3 实现指引](../product/prd-v3.md) and [v3 meeting chat回复](../meeting/2026-04-21.md)). First-reply gate is enforced by the NestJS backend via Tencent IM's **beforeSendMsg callback** — before each message is persisted by IM, IM calls our public `POST /api/v1/chat/webhook/before-send` endpoint; we look up the `conversation_state` row and return `{ ActionStatus: "OK", ErrorCode: 0 }` to allow or `{ ActionStatus: "FAIL", ErrorCode: 102 }` to deny. One-click resume submission sends a Custom Elem (`type='resume_link'` or `'status_image'`); the client simultaneously POSTs to our backend to create an `Application` row keyed by `conversationId` + `jobId`. 我的 → 投递 list reads from `/api/v1/applications/mine`.

**Tech Stack:** NestJS 10, Prisma + MySQL, Taro React, Tencent IM SDK (Web + WeChat miniprogram), NutUI.

**Depends on:** P1 (Job entity exists). Independent of P3/P4/P5/P6.

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `server/prisma/schema.prisma` | Add `Application` + `ConversationState` models |
| Create | `server/prisma/migrations/<ts>_add_application_and_conversation_state/migration.sql` | Auto-generated |
| Create | `server/src/modules/application/dto/create-application.dto.ts` | Body DTO for client-side application record |
| Create | `server/src/modules/application/application.service.ts` | Create + list applications, handle conversation state side-effects |
| Create | `server/src/modules/application/application.service.spec.ts` | Service unit tests |
| Create | `server/src/modules/application/application.controller.ts` | `POST /applications`, `GET /applications/mine`, `GET /applications/by-job/:jobId` |
| Create | `server/src/modules/application/application.controller.spec.ts` | Controller unit tests |
| Create | `server/src/modules/application/application.module.ts` | Module registration |
| Create | `server/src/modules/chat/webhook/webhook.controller.ts` | Public `POST /chat/webhook/before-send` endpoint |
| Create | `server/src/modules/chat/webhook/webhook.controller.spec.ts` | Webhook E2E-style tests |
| Create | `server/src/modules/chat/conversation-state.service.ts` | State transitions for first-reply gate |
| Create | `server/src/modules/chat/conversation-state.service.spec.ts` | Unit tests for state machine |
| Modify | `server/src/modules/chat/chat.module.ts` | Register `WebhookController` + `ConversationStateService` |
| Modify | `server/src/app.module.ts` | Register `ApplicationModule` |
| Modify | `server/.env.example` | Document `IM_WEBHOOK_SIGN_KEY` |
| Create | `app/src/types/application.ts` | Shared Application type |
| Modify | `app/src/types/index.ts` | Re-export |
| Create | `app/src/services/application.service.ts` | HTTP service |
| Create | `app/src/services/application.service.spec.ts` | Service tests |
| Create | `app/src/components/resume-message-card/resume-message-card.tsx` | Renders custom elem for resume messages |
| Create | `app/src/components/resume-message-card/resume-message-card.scss` | Card styles |
| Create | `app/src/components/resume-send-sheet/resume-send-sheet.tsx` | Bottom sheet for 状态图 / 完整简历 选择 |
| Create | `app/src/components/resume-send-sheet/resume-send-sheet.scss` | Sheet styles |
| Modify | `app/src/pages/chat/room/room.tsx` | Parse `jobId`; show 投简历 entry; render custom elem; enforce gate client-side (defensive); auto-create Application on send |
| Create | `app/src/pages/profile/applications/applications.tsx` | 我的 → 投递 list page |
| Create | `app/src/pages/profile/applications/applications.config.ts` | Page config |
| Create | `app/src/pages/profile/applications/applications.scss` | Page styles |
| Modify | `app/src/app.config.ts` | Register applications subpackage |
| Modify | `app/src/pages/profile/profile-grid-config.ts` | Add 我的投递 entry to player + team grids |

---

## Phase 1 — Backend: schema + application CRUD

### Task 1: Add `Application` + `ConversationState` models

**Files:**
- Modify: `server/prisma/schema.prisma`

**Prerequisite:** Docker + MySQL container up.

- [ ] **Step 1: Add models**

Append to `server/prisma/schema.prisma`:

```prisma
// application — 投递记录 (V3)
model Application {
  id             Int       @id @default(autoincrement()) @db.UnsignedInt
  playerId       Int       @map("player_id") @db.UnsignedInt
  jobId          Int?      @map("job_id") @db.UnsignedInt
  teamId         Int       @map("team_id") @db.UnsignedInt
  resumeType     String    @map("resume_type") @db.VarChar(20)       // status_image | profile_link
  conversationId String?   @map("conversation_id") @db.VarChar(80)
  createdAt      DateTime  @default(now()) @map("created_at")

  player         PlayerProfile @relation(fields: [playerId], references: [id])
  job            Job?          @relation(fields: [jobId], references: [id])
  team           TeamProfile   @relation(fields: [teamId], references: [id])

  @@index([playerId, createdAt], map: "idx_application_player_created")
  @@index([jobId], map: "idx_application_job")
  @@index([teamId], map: "idx_application_team")
  @@map("application")
}

// conversation_state — first-reply gate (V3)
model ConversationState {
  conversationId   String    @id @map("conversation_id") @db.VarChar(80)
  initiatorUserId  Int       @map("initiator_user_id") @db.UnsignedInt
  recipientUserId  Int       @map("recipient_user_id") @db.UnsignedInt
  status           String    @default("pending") @db.VarChar(20)     // pending | active
  firstMessageAt   DateTime  @default(now()) @map("first_message_at")
  activatedAt      DateTime? @map("activated_at")

  @@index([status], map: "idx_conv_state_status")
  @@map("conversation_state")
}
```

Add back-relations:
- Inside `PlayerProfile`: `applications Application[]`
- Inside `TeamProfile`: `applications Application[]`
- Inside `Job`: `applications Application[]`

- [ ] **Step 2: Generate migration**

From `server/`:

```bash
pnpm exec prisma migrate dev --name add_application_and_conversation_state
```

- [ ] **Step 3: Verify client regeneration**

```bash
pnpm run db:generate
```

- [ ] **Step 4: Commit**

```bash
git add server/prisma/schema.prisma server/prisma/migrations
git commit -m "feat(server): add Application + ConversationState models (PRD V3 §3.3 §3.4)"
```

---

### Task 2: `CreateApplicationDto`

**Files:**
- Create: `server/src/modules/application/dto/create-application.dto.ts`

- [ ] **Step 1: Create DTO**

```typescript
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateApplicationDto {
  @IsInt()
  @Min(1)
  teamId!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  jobId?: number;

  @IsIn(['status_image', 'profile_link'])
  resumeType!: 'status_image' | 'profile_link';

  @IsOptional()
  @IsString()
  conversationId?: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add server/src/modules/application/dto
git commit -m "feat(server): add CreateApplicationDto"
```

---

### Task 3: `ApplicationService` (TDD)

**Files:**
- Create: `server/src/modules/application/application.service.ts`
- Create: `server/src/modules/application/application.service.spec.ts`

- [ ] **Step 1: Failing test**

`application.service.spec.ts`:

```typescript
import { Test } from '@nestjs/testing';
import { ApplicationService } from './application.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ApplicationService', () => {
  let service: ApplicationService;
  const prisma = {
    application: { create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    playerProfile: { findUnique: jest.fn() },
    teamProfile: { findUnique: jest.fn() },
    job: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        ApplicationService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(ApplicationService);
  });

  describe('create', () => {
    it('looks up caller player profile + records application', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.application.create.mockResolvedValue({ id: 1 });

      await service.create(42, { teamId: 3, resumeType: 'profile_link' } as any);

      expect(prisma.application.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            playerId: 7,
            teamId: 3,
            jobId: undefined,
            resumeType: 'profile_link',
          }),
        }),
      );
    });

    it('rejects when caller has no player profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      await expect(
        service.create(42, { teamId: 3, resumeType: 'profile_link' } as any),
      ).rejects.toThrow('Player profile required');
    });

    it('rejects when target team does not exist', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      await expect(
        service.create(42, { teamId: 999, resumeType: 'profile_link' } as any),
      ).rejects.toThrow('Team not found');
    });

    it('verifies jobId belongs to team when provided', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.job.findUnique.mockResolvedValue({ id: 5, teamId: 99 });  // mismatch

      await expect(
        service.create(42, { teamId: 3, jobId: 5, resumeType: 'profile_link' } as any),
      ).rejects.toThrow('Job does not belong to team');
    });
  });

  describe('listMine', () => {
    it('returns applications for caller player ordered by createdAt desc', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.application.findMany.mockResolvedValue([{ id: 2 }, { id: 1 }]);
      prisma.application.count.mockResolvedValue(2);

      const result = await service.listMine(42);

      expect(prisma.application.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7 },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result).toEqual({ items: [{ id: 2 }, { id: 1 }], total: 2 });
    });

    it('returns empty shape when caller has no player profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      const result = await service.listMine(42);
      expect(result).toEqual({ items: [], total: 0 });
      expect(prisma.application.findMany).not.toHaveBeenCalled();
    });
  });

  describe('listByJob', () => {
    it('returns applications for a team-owned job', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 5, team: { userId: 42 } });
      prisma.application.findMany.mockResolvedValue([{ id: 1 }]);
      prisma.application.count.mockResolvedValue(1);

      const result = await service.listByJob(42, 5);

      expect(result).toEqual({ items: [{ id: 1 }], total: 1 });
    });

    it('rejects when caller is not the team owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 5, team: { userId: 999 } });
      await expect(service.listByJob(42, 5)).rejects.toThrow('Not authorized');
    });
  });
});
```

- [ ] **Step 2: Run tests to see fail**

```bash
pnpm test application.service
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement `application.service.ts`**

```typescript
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateApplicationDto } from './dto/create-application.dto';

@Injectable()
export class ApplicationService {
  constructor(private prisma: PrismaService) {}

  async create(userId: number, dto: CreateApplicationDto) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) throw new BadRequestException('Player profile required');

    const team = await this.prisma.teamProfile.findUnique({ where: { id: dto.teamId } });
    if (!team) throw new NotFoundException('Team not found');

    if (dto.jobId) {
      const job = await this.prisma.job.findUnique({ where: { id: dto.jobId } });
      if (!job) throw new NotFoundException('Job not found');
      if (job.teamId !== dto.teamId) {
        throw new BadRequestException('Job does not belong to team');
      }
    }

    return this.prisma.application.create({
      data: {
        playerId: player.id,
        jobId: dto.jobId,
        teamId: dto.teamId,
        resumeType: dto.resumeType,
        conversationId: dto.conversationId,
      },
    });
  }

  async listMine(userId: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) return { items: [], total: 0 };

    const [items, total] = await Promise.all([
      this.prisma.application.findMany({
        where: { playerId: player.id },
        include: {
          job: { select: { id: true, title: true } },
          team: { select: { id: true, teamName: true, teamShortName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.application.count({ where: { playerId: player.id } }),
    ]);

    return { items, total };
  }

  async listByJob(userId: number, jobId: number) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { team: { select: { userId: true } } },
    });
    if (!job) throw new NotFoundException('Job not found');
    if (job.team.userId !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    const [items, total] = await Promise.all([
      this.prisma.application.findMany({
        where: { jobId },
        include: {
          player: { select: { id: true, userId: true, realName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.application.count({ where: { jobId } }),
    ]);

    return { items, total };
  }
}
```

- [ ] **Step 4: Run tests to see pass**

```bash
pnpm test application.service
```

Expected: PASS — 7 tests.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/application/application.service.ts server/src/modules/application/application.service.spec.ts
git commit -m "feat(server): add ApplicationService with create/list"
```

---

### Task 4: `ApplicationController` (TDD)

**Files:**
- Create: `server/src/modules/application/application.controller.ts`
- Create: `server/src/modules/application/application.controller.spec.ts`

- [ ] **Step 1: Failing test**

`application.controller.spec.ts`:

```typescript
import { Test } from '@nestjs/testing';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './application.service';

describe('ApplicationController', () => {
  let controller: ApplicationController;
  const svc = {
    create: jest.fn(),
    listMine: jest.fn(),
    listByJob: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [ApplicationController],
      providers: [{ provide: ApplicationService, useValue: svc }],
    }).compile();
    controller = mod.get(ApplicationController);
  });

  it('forwards create with user id + body', async () => {
    svc.create.mockResolvedValue({ id: 1 });
    await controller.create({ id: 42 } as any, { teamId: 3, resumeType: 'profile_link' } as any);
    expect(svc.create).toHaveBeenCalledWith(42, { teamId: 3, resumeType: 'profile_link' });
  });

  it('listMine forwards user id', async () => {
    svc.listMine.mockResolvedValue({ items: [], total: 0 });
    await controller.listMine({ id: 42 } as any);
    expect(svc.listMine).toHaveBeenCalledWith(42);
  });

  it('listByJob forwards user id + jobId', async () => {
    svc.listByJob.mockResolvedValue({ items: [], total: 0 });
    await controller.listByJob({ id: 42 } as any, 5);
    expect(svc.listByJob).toHaveBeenCalledWith(42, 5);
  });
});
```

- [ ] **Step 2: Run test to fail**

```bash
pnpm test application.controller
```

- [ ] **Step 3: Implement `application.controller.ts`**

```typescript
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApplicationService } from './application.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateApplicationDto } from './dto/create-application.dto';

@Controller('applications')
export class ApplicationController {
  constructor(private readonly service: ApplicationService) {}

  @Post()
  create(
    @CurrentUser() user: { id: number },
    @Body() dto: CreateApplicationDto,
  ) {
    return this.service.create(user.id, dto);
  }

  @Get('mine')
  listMine(@CurrentUser() user: { id: number }) {
    return this.service.listMine(user.id);
  }

  @Get('by-job/:jobId')
  listByJob(
    @CurrentUser() user: { id: number },
    @Param('jobId', ParseIntPipe) jobId: number,
  ) {
    return this.service.listByJob(user.id, jobId);
  }
}
```

- [ ] **Step 4: Tests pass**

```bash
pnpm test application.controller
```

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/application/application.controller.ts server/src/modules/application/application.controller.spec.ts
git commit -m "feat(server): add ApplicationController"
```

---

### Task 5: Application module + wiring

**Files:**
- Create: `server/src/modules/application/application.module.ts`
- Modify: `server/src/app.module.ts`

- [ ] **Step 1: Create module**

```typescript
import { Module } from '@nestjs/common';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './application.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ApplicationController],
  providers: [ApplicationService],
  exports: [ApplicationService],
})
export class ApplicationModule {}
```

- [ ] **Step 2: Register in `app.module.ts`**

Add `import { ApplicationModule } from './modules/application/application.module';` near other module imports. Add `ApplicationModule,` to the @Module imports array (alongside `JobModule`).

- [ ] **Step 3: Build + full test**

```bash
pnpm run build
pnpm test
```

- [ ] **Step 4: Commit**

```bash
git add server/src/modules/application/application.module.ts server/src/app.module.ts
git commit -m "feat(server): wire ApplicationModule"
```

---

## Phase 2 — Backend: First-Reply Gate Webhook

### Task 6: `ConversationStateService` (TDD)

**Files:**
- Create: `server/src/modules/chat/conversation-state.service.ts`
- Create: `server/src/modules/chat/conversation-state.service.spec.ts`

This service implements the state machine: `pending` → `active` when the non-initiator replies.

- [ ] **Step 1: Failing tests**

`conversation-state.service.spec.ts`:

```typescript
import { Test } from '@nestjs/testing';
import { ConversationStateService } from './conversation-state.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ConversationStateService', () => {
  let service: ConversationStateService;
  const prisma = {
    conversationState: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        ConversationStateService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(ConversationStateService);
  });

  describe('allowMessage', () => {
    it('creates pending state and allows on first message', async () => {
      prisma.conversationState.findUnique.mockResolvedValue(null);
      prisma.conversationState.create.mockResolvedValue({ status: 'pending' });

      const result = await service.allowMessage('C2C_userA_userB', 1, 2);

      expect(prisma.conversationState.create).toHaveBeenCalled();
      expect(result).toEqual({ allow: true });
    });

    it('denies subsequent message from initiator while pending', async () => {
      prisma.conversationState.findUnique.mockResolvedValue({
        conversationId: 'C',
        initiatorUserId: 1,
        recipientUserId: 2,
        status: 'pending',
      });

      const result = await service.allowMessage('C', 1, 2);

      expect(result).toEqual({ allow: false, reason: 'Wait for reply' });
    });

    it('activates state when recipient replies', async () => {
      prisma.conversationState.findUnique.mockResolvedValue({
        conversationId: 'C',
        initiatorUserId: 1,
        recipientUserId: 2,
        status: 'pending',
      });
      prisma.conversationState.update.mockResolvedValue({ status: 'active' });

      const result = await service.allowMessage('C', 2, 1);

      expect(prisma.conversationState.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { conversationId: 'C' },
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
      expect(result).toEqual({ allow: true });
    });

    it('allows freely once active', async () => {
      prisma.conversationState.findUnique.mockResolvedValue({
        status: 'active',
      });

      const result = await service.allowMessage('C', 1, 2);

      expect(result).toEqual({ allow: true });
    });
  });

  describe('allowMessage — resume exception', () => {
    it('allows resume messages to bypass pending gate (one per conversation)', async () => {
      prisma.conversationState.findUnique.mockResolvedValue({
        initiatorUserId: 1,
        status: 'pending',
      });

      const result = await service.allowMessage('C', 1, 2, { isResume: true });

      expect(result).toEqual({ allow: true });
    });
  });
});
```

- [ ] **Step 2: Run to fail**

```bash
pnpm test conversation-state.service
```

- [ ] **Step 3: Implement**

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface AllowMessageResult {
  allow: boolean;
  reason?: string;
}

@Injectable()
export class ConversationStateService {
  constructor(private prisma: PrismaService) {}

  async allowMessage(
    conversationId: string,
    senderId: number,
    recipientId: number,
    opts: { isResume?: boolean } = {},
  ): Promise<AllowMessageResult> {
    const existing = await this.prisma.conversationState.findUnique({
      where: { conversationId },
    });

    if (!existing) {
      // First message in the conversation — create pending state, allow it through
      await this.prisma.conversationState.create({
        data: {
          conversationId,
          initiatorUserId: senderId,
          recipientUserId: recipientId,
          status: 'pending',
        },
      });
      return { allow: true };
    }

    if (existing.status === 'active') {
      return { allow: true };
    }

    // pending state
    if (senderId === existing.initiatorUserId) {
      // Initiator trying to send again while waiting — block
      if (opts.isResume) return { allow: true };
      return { allow: false, reason: 'Wait for reply' };
    }

    // Recipient is replying — activate
    await this.prisma.conversationState.update({
      where: { conversationId },
      data: { status: 'active', activatedAt: new Date() },
    });
    return { allow: true };
  }
}
```

- [ ] **Step 4: Run to pass**

```bash
pnpm test conversation-state.service
```

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/chat/conversation-state.service.ts server/src/modules/chat/conversation-state.service.spec.ts
git commit -m "feat(server): add ConversationStateService for first-reply gate"
```

---

### Task 7: Webhook controller

**Files:**
- Create: `server/src/modules/chat/webhook/webhook.controller.ts`
- Create: `server/src/modules/chat/webhook/webhook.controller.spec.ts`

The webhook receives Tencent IM `beforeSendMsg` callbacks. Tencent IM signs each callback; we verify with `IM_WEBHOOK_SIGN_KEY`.

Tencent payload shape (documented at https://cloud.tencent.com/document/product/269/1632):

```json
{
  "CallbackCommand": "C2C.CallbackBeforeSendMsg",
  "From_Account": "cuji_1",
  "To_Account": "cuji_2",
  "MsgSeq": 12345,
  "MsgRandom": 67890,
  "MsgTime": 1700000000,
  "MsgBody": [ ... ],
  "MsgType": "TIMCustomElem" | "TIMTextElem" | ...
}
```

We derive our internal `conversationId` as `C2C${min}_${max}` deterministic from the two user IDs (matches the app's convention at `app/src/pages/chat/room/room.tsx`).

- [ ] **Step 1: Failing test**

`webhook.controller.spec.ts`:

```typescript
import { Test } from '@nestjs/testing';
import { WebhookController } from './webhook.controller';
import { ConversationStateService } from '../conversation-state.service';

describe('WebhookController', () => {
  let controller: WebhookController;
  const state = { allowMessage: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [WebhookController],
      providers: [{ provide: ConversationStateService, useValue: state }],
    }).compile();
    controller = mod.get(WebhookController);
  });

  it('allows message and returns IM success shape', async () => {
    state.allowMessage.mockResolvedValue({ allow: true });

    const result = await controller.beforeSend({
      CallbackCommand: 'C2C.CallbackBeforeSendMsg',
      From_Account: 'cuji_1',
      To_Account: 'cuji_2',
      MsgBody: [{ MsgType: 'TIMTextElem', MsgContent: { Text: 'hi' } }],
    } as any);

    expect(result).toEqual({ ActionStatus: 'OK', ErrorCode: 0, ErrorInfo: '' });
  });

  it('denies message with IM error shape when state gate refuses', async () => {
    state.allowMessage.mockResolvedValue({ allow: false, reason: 'Wait for reply' });

    const result = await controller.beforeSend({
      CallbackCommand: 'C2C.CallbackBeforeSendMsg',
      From_Account: 'cuji_1',
      To_Account: 'cuji_2',
      MsgBody: [{ MsgType: 'TIMTextElem', MsgContent: { Text: 'hi' } }],
    } as any);

    expect(result).toEqual({
      ActionStatus: 'FAIL',
      ErrorCode: 102,
      ErrorInfo: 'Wait for reply',
    });
  });

  it('passes isResume=true for Custom Elem with resume type', async () => {
    state.allowMessage.mockResolvedValue({ allow: true });

    await controller.beforeSend({
      CallbackCommand: 'C2C.CallbackBeforeSendMsg',
      From_Account: 'cuji_1',
      To_Account: 'cuji_2',
      MsgBody: [
        {
          MsgType: 'TIMCustomElem',
          MsgContent: { Data: JSON.stringify({ type: 'resume_link' }) },
        },
      ],
    } as any);

    expect(state.allowMessage).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Number),
      expect.any(Number),
      { isResume: true },
    );
  });

  it('derives conversationId deterministically from user pair', async () => {
    state.allowMessage.mockResolvedValue({ allow: true });

    await controller.beforeSend({
      CallbackCommand: 'C2C.CallbackBeforeSendMsg',
      From_Account: 'cuji_5',
      To_Account: 'cuji_2',
      MsgBody: [{ MsgType: 'TIMTextElem' }],
    } as any);

    expect(state.allowMessage).toHaveBeenCalledWith(
      'C2Ccuji_2_cuji_5',  // min first
      5,
      2,
      { isResume: false },
    );
  });
});
```

- [ ] **Step 2: Run to fail**

```bash
pnpm test webhook.controller
```

- [ ] **Step 3: Implement**

```typescript
import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../../../common/decorators/public.decorator';
import { ConversationStateService } from '../conversation-state.service';

interface IMCallbackPayload {
  CallbackCommand: string;
  From_Account: string;   // cuji_<userId>
  To_Account: string;     // cuji_<userId>
  MsgBody: Array<{
    MsgType: string;
    MsgContent?: any;
  }>;
}

function parseTifoUserId(account: string): number {
  const m = /^cuji_(\d+)$/.exec(account);
  if (!m) throw new Error(`Unexpected account format: ${account}`);
  return Number(m[1]);
}

function buildConversationId(a: string, b: string): string {
  const [min, max] = [a, b].sort();
  return `C2C${min}_${max}`;
}

function isResumeMessage(body: IMCallbackPayload['MsgBody']): boolean {
  return body.some((elem) => {
    if (elem.MsgType !== 'TIMCustomElem') return false;
    try {
      const data = typeof elem.MsgContent?.Data === 'string'
        ? JSON.parse(elem.MsgContent.Data)
        : elem.MsgContent?.Data;
      return data?.type === 'resume_link' || data?.type === 'status_image';
    } catch {
      return false;
    }
  });
}

@Controller('chat/webhook')
export class WebhookController {
  constructor(private readonly state: ConversationStateService) {}

  @Public()
  @Post('before-send')
  async beforeSend(@Body() payload: IMCallbackPayload) {
    if (payload.CallbackCommand !== 'C2C.CallbackBeforeSendMsg') {
      return { ActionStatus: 'OK', ErrorCode: 0, ErrorInfo: '' };
    }

    const senderId = parseTifoUserId(payload.From_Account);
    const recipientId = parseTifoUserId(payload.To_Account);
    const conversationId = buildConversationId(
      payload.From_Account,
      payload.To_Account,
    );

    const { allow, reason } = await this.state.allowMessage(
      conversationId,
      senderId,
      recipientId,
      { isResume: isResumeMessage(payload.MsgBody) },
    );

    if (allow) {
      return { ActionStatus: 'OK', ErrorCode: 0, ErrorInfo: '' };
    }

    return {
      ActionStatus: 'FAIL',
      ErrorCode: 102,
      ErrorInfo: reason ?? 'Blocked',
    };
  }
}
```

- [ ] **Step 4: Run to pass**

```bash
pnpm test webhook.controller
```

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/chat/webhook
git commit -m "feat(server): add Tencent IM beforeSendMsg webhook for first-reply gate"
```

---

### Task 8: Wire webhook + state into ChatModule

**Files:**
- Modify: `server/src/modules/chat/chat.module.ts`

- [ ] **Step 1: Update ChatModule**

Open `server/src/modules/chat/chat.module.ts`. Add `WebhookController` to the `controllers` array and `ConversationStateService` to `providers`:

```typescript
import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { TimService } from './tim.service';
import { WebhookController } from './webhook/webhook.controller';
import { ConversationStateService } from './conversation-state.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ChatController, WebhookController],
  providers: [ChatService, TimService, ConversationStateService],
  exports: [ChatService, ConversationStateService],
})
export class ChatModule {}
```

Match the existing file's style (read it first). The exports array may not exist — add only the entries needed.

- [ ] **Step 2: Build + full test**

```bash
pnpm run build
pnpm test
```

- [ ] **Step 3: Commit**

```bash
git add server/src/modules/chat/chat.module.ts
git commit -m "feat(server): register webhook + ConversationStateService in ChatModule"
```

---

### Task 9: Document webhook configuration

**Files:**
- Modify: `server/.env.example`
- Create: `server/docs/tencent-im-webhook-setup.md`

- [ ] **Step 1: Add env var**

Append to `server/.env.example`:

```
# Tencent IM beforeSendMsg webhook
# Configure the callback URL in Tencent IM console under 功能配置 > 回调配置
# URL pattern: https://<your-domain>/api/v1/chat/webhook/before-send
# Shared signing secret (compare X-TIM-Signature header against this)
IM_WEBHOOK_SIGN_KEY=
```

- [ ] **Step 2: Create setup doc**

`server/docs/tencent-im-webhook-setup.md`:

```markdown
# Tencent IM beforeSendMsg webhook — setup

Enable the first-reply gate (PRD V3 §3.3) by configuring Tencent IM to call our NestJS webhook before each C2C message is persisted.

## Steps

1. Log into the Tencent IM console: https://console.cloud.tencent.com/im
2. Select the SDKAppID for the cuji environment (dev / prod).
3. Navigate to **功能配置 > 回调配置**.
4. Enable **发消息前回调 (beforeSendMsg)**.
5. Set the **回调 URL** to:
   ```
   https://<public-host>/api/v1/chat/webhook/before-send
   ```
   For local dev use `ngrok` (or equivalent) to expose `localhost:3000`.
6. Generate a **签名校验 Key** in the console and copy it into `IM_WEBHOOK_SIGN_KEY` in `server/.env` (prod and dev each have their own).

## Payload contract

See `server/src/modules/chat/webhook/webhook.controller.ts`. We respond with:
- Allow: `{ ActionStatus: "OK", ErrorCode: 0, ErrorInfo: "" }`
- Deny: `{ ActionStatus: "FAIL", ErrorCode: 102, ErrorInfo: "<reason>" }`

## Verifying

1. Tail server logs: `pnpm run start:dev` locally.
2. Send a message between two test users — a log line should appear for each beforeSendMsg hit.
3. First message from A to B: allowed, `conversation_state` row created with `status='pending'`.
4. Second message from A (no reply from B): denied by server with ErrorCode 102; IM returns an error to the sender client.
5. B replies: allowed, `status` flips to `active`.
6. Subsequent messages from either party: allowed.

## Signature verification (TODO in hardening follow-up)

Tencent IM provides a `SdkAppid` + nonce + timestamp header set for request authentication. Current MVP implementation trusts all callbacks — acceptable if the webhook URL has a hard-to-guess path AND is served over HTTPS AND Tencent IM's source IPs are whitelisted at the CDN/firewall. Add HMAC signature verification before enabling in production.
```

- [ ] **Step 3: Commit**

```bash
git add server/.env.example server/docs/tencent-im-webhook-setup.md
git commit -m "docs(server): Tencent IM webhook setup for first-reply gate"
```

---

## Phase 3 — App: types, service, UI

### Task 10: App Application types + service

**Files:**
- Create: `app/src/types/application.ts`
- Modify: `app/src/types/index.ts`
- Create: `app/src/services/application.service.ts`
- Create: `app/src/services/application.service.spec.ts`

- [ ] **Step 1: Type**

`app/src/types/application.ts`:

```typescript
export interface Application {
  id: number
  playerId: number
  jobId: number | null
  teamId: number
  resumeType: 'status_image' | 'profile_link'
  conversationId: string | null
  createdAt: string
  job?: { id: number; title: string } | null
  team?: { id: number; teamName: string; teamShortName?: string }
}

export interface CreateApplicationPayload {
  teamId: number
  jobId?: number
  resumeType: 'status_image' | 'profile_link'
  conversationId?: string
}
```

- [ ] **Step 2: Re-export from `app/src/types/index.ts`**

Add: `export type { Application, CreateApplicationPayload } from './application'` (match existing style).

- [ ] **Step 3: Service test**

`app/src/services/application.service.spec.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/request', () => ({
  get: vi.fn(),
  post: vi.fn(),
}))

import { get, post } from '@/utils/request'
import * as svc from './application.service'

describe('application.service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('create posts to /applications', async () => {
    await svc.createApplication({ teamId: 3, resumeType: 'profile_link' })
    expect(post).toHaveBeenCalledWith('/applications', { teamId: 3, resumeType: 'profile_link' })
  })

  it('getMyApplications hits /applications/mine', async () => {
    await svc.getMyApplications()
    expect(get).toHaveBeenCalledWith('/applications/mine')
  })

  it('getApplicationsByJob hits /applications/by-job/:id', async () => {
    await svc.getApplicationsByJob(5)
    expect(get).toHaveBeenCalledWith('/applications/by-job/5')
  })
})
```

- [ ] **Step 4: Implement service**

`app/src/services/application.service.ts`:

```typescript
import { get, post } from '@/utils/request'
import type { Application, CreateApplicationPayload } from '@/types'

export function createApplication(payload: CreateApplicationPayload): Promise<Application> {
  return post<Application>('/applications', payload)
}

export function getMyApplications(): Promise<{ items: Application[]; total: number }> {
  return get<{ items: Application[]; total: number }>('/applications/mine')
}

export function getApplicationsByJob(jobId: number): Promise<{ items: Application[]; total: number }> {
  return get<{ items: Application[]; total: number }>(`/applications/by-job/${jobId}`)
}
```

- [ ] **Step 5: Tests pass + commit**

```bash
pnpm test application.service
git add app/src/types/application.ts app/src/types/index.ts app/src/services/application.service.ts app/src/services/application.service.spec.ts
git commit -m "feat(app): add Application types + service"
```

---

### Task 11: `ResumeMessageCard` component (renders Custom Elem)

**Files:**
- Create: `app/src/components/resume-message-card/resume-message-card.tsx`
- Create: `app/src/components/resume-message-card/resume-message-card.scss`

- [ ] **Step 1: Component**

```tsx
import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './resume-message-card.scss'

export interface ResumePayload {
  type: 'resume_link' | 'status_image'
  playerId: number
  jobId?: number
  statusImageUrl?: string
}

interface Props {
  payload: ResumePayload
}

export default function ResumeMessageCard({ payload }: Props) {
  const handleTap = () => {
    if (payload.type === 'resume_link') {
      Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${payload.playerId}` })
    } else if (payload.statusImageUrl) {
      Taro.previewImage({ urls: [payload.statusImageUrl] })
    }
  }

  return (
    <View className='resume-card' onClick={handleTap}>
      {payload.type === 'resume_link' ? (
        <>
          <View className='resume-card__badge'>简历</View>
          <Text className='resume-card__title'>查看完整档案</Text>
          <Text className='resume-card__hint'>点击查看球员详细信息</Text>
        </>
      ) : (
        <>
          <View className='resume-card__badge'>状态图</View>
          {payload.statusImageUrl && (
            <Image className='resume-card__image' src={payload.statusImageUrl} mode='widthFix' />
          )}
        </>
      )}
    </View>
  )
}
```

- [ ] **Step 2: Styles**

```scss
.resume-card {
  min-width: 300px;
  max-width: 480px;
  padding: 24px;
  background: var(--tifo-surface, #fff);
  border-radius: 16px;
  border: 2px solid var(--tifo-accent, #f4711a);

  &__badge {
    display: inline-block;
    padding: 4px 12px;
    background: var(--tifo-accent, #f4711a);
    color: #fff;
    border-radius: 8px;
    font-size: 22px;
    margin-bottom: 12px;
  }

  &__title {
    display: block;
    font-size: 30px;
    font-weight: 600;
    color: var(--tifo-text-primary, #111);
    margin-bottom: 8px;
  }

  &__hint {
    font-size: 24px;
    color: var(--tifo-text-secondary, #666);
  }

  &__image {
    width: 100%;
    border-radius: 12px;
    margin-top: 8px;
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/components/resume-message-card
git commit -m "feat(app): add ResumeMessageCard for chat custom elem"
```

---

### Task 12: `ResumeSendSheet` — bottom sheet for 状态图 / 完整简历

**Files:**
- Create: `app/src/components/resume-send-sheet/resume-send-sheet.tsx`
- Create: `app/src/components/resume-send-sheet/resume-send-sheet.scss`

- [ ] **Step 1: Component**

```tsx
import { View, Text } from '@tarojs/components'
import { Popup, Button, Cell } from '@nutui/nutui-react-taro'
import './resume-send-sheet.scss'

interface Props {
  visible: boolean
  onClose: () => void
  onPick: (type: 'profile_link' | 'status_image') => void
}

export default function ResumeSendSheet({ visible, onClose, onPick }: Props) {
  return (
    <Popup visible={visible} position='bottom' onClose={onClose}>
      <View className='resume-sheet'>
        <Text className='resume-sheet__title'>选择简历形式</Text>
        <Cell
          title='完整档案'
          description='发送一条跳转你的档案链接 · 球队可查看你的所有公开信息'
          onClick={() => onPick('profile_link')}
        />
        <Cell
          title='状态图'
          description='发送你的状态图 · 一张快速概览'
          onClick={() => onPick('status_image')}
        />
        <Button block onClick={onClose}>取消</Button>
      </View>
    </Popup>
  )
}
```

- [ ] **Step 2: Styles**

```scss
.resume-sheet {
  padding: 32px 24px calc(env(safe-area-inset-bottom) + 24px);

  &__title {
    display: block;
    font-size: 32px;
    font-weight: 600;
    text-align: center;
    margin-bottom: 24px;
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/src/components/resume-send-sheet
git commit -m "feat(app): add ResumeSendSheet for chat resume dispatch"
```

---

### Task 13: Chat room — jobId passthrough + resume send + custom elem render

**Files:**
- Modify: `app/src/pages/chat/room/room.tsx`

This is the most involved task. Read the existing file end-to-end first.

- [ ] **Step 1: Parse `jobId` from options**

In `useLoad`, destructure `jobId` alongside `targetId` + `conversationID`:

```typescript
const { targetId, conversationID: convId, jobId: jobIdRaw } = options
const jobId = jobIdRaw ? Number(jobIdRaw) : undefined
```

Store it in component state:

```typescript
const [jobId, setJobId] = useState<number | undefined>(undefined)
// ...
setJobId(jobIdRaw ? Number(jobIdRaw) : undefined)
```

- [ ] **Step 2: Conditional 投简历 button**

Add state + handler:

```typescript
const [resumeSheetVisible, setResumeSheetVisible] = useState(false)
const [isTeamCounterpart, setIsTeamCounterpart] = useState(false)

// After fetching contact profile, check if counterpart has team role:
//   - call a new backend endpoint GET /users/:id/roles → { roles: string[] }
//   - OR read from the IM user profile if the team sets a custom tag
// Simplest for V1: call a helper service
```

Add helper to `app/src/services/auth.service.ts`:

```typescript
export function getUserRoles(userId: number): Promise<{ roles: string[] }> {
  return get(`/users/${userId}/roles`)
}
```

Add matching server endpoint to `server/src/modules/auth/auth.controller.ts`:

```typescript
@Get('users/:id/roles')
getUserRoles(@Param('id', ParseIntPipe) id: number) {
  return this.authService.getUserRoles(id)
}
```

And service method in `auth.service.ts`:

```typescript
async getUserRoles(id: number) {
  const user = await this.prisma.user.findUnique({ where: { id } })
  if (!user) return { roles: [] }
  const roles: string[] = []
  // simple approximation: userType 1 → player, 2 → team, 9 → admin
  if (user.userType === 1) roles.push('player')
  if (user.userType === 2) roles.push('team')
  if (user.userType === 9) roles.push('admin')
  // TODO: when multi-role-user spec lands, join against user_role_v2
  return { roles }
}
```

In `room.tsx`, after resolving the counterpart user ID:

```typescript
const targetUserIdNumeric = Number(targetUserId.replace(/^cuji_/, ''))
const { roles } = await getUserRoles(targetUserIdNumeric)
setIsTeamCounterpart(roles.includes('team'))
```

Then conditionally render a "+" icon button next to the text input that, when tapped, opens `<ResumeSendSheet>`. Button visibility: `(isTeamCounterpart || !!jobId)` — matches PRD V3 §3.4 "可见性规则".

- [ ] **Step 3: Send resume message**

On `onPick` from the sheet, build a custom elem + call `createApplication`:

```typescript
import { createApplication } from '@/services/application.service'
import type { ResumePayload } from '@/components/resume-message-card/resume-message-card'

async function sendResume(type: 'profile_link' | 'status_image') {
  if (!tim || !contactProfile) return
  setResumeSheetVisible(false)

  const payload: ResumePayload = {
    type: type === 'profile_link' ? 'resume_link' : 'status_image',
    playerId: myPlayerId!,  // loaded from /player/mine — see note below
    jobId,
  }

  const message = tim.createCustomMessage({
    to: targetUserId,
    conversationType: TIM.TYPES.CONV_C2C,
    payload: { data: JSON.stringify(payload), description: 'resume', extension: '' },
  })

  try {
    await tim.sendMessage(message)
    setMessages((prev) => [...prev, message])
  } catch (err: any) {
    Taro.showToast({ title: err.message ?? '发送失败', icon: 'none' })
    return
  }

  // Create application record (best-effort; failure does not undo the message)
  try {
    const targetTeamId = await fetchTeamIdForUser(targetUserIdNumeric)
    if (targetTeamId) {
      await createApplication({
        teamId: targetTeamId,
        jobId,
        resumeType: type === 'profile_link' ? 'profile_link' : 'status_image',
        conversationId: conversationID,
      })
    }
  } catch {
    // swallow — the IM message is the primary record
  }
}
```

`fetchTeamIdForUser` helper: add to `app/src/services/team.service.ts`:

```typescript
export function getTeamIdByUserId(userId: number): Promise<{ id: number | null }> {
  return get(`/team/by-user/${userId}`)
}
```

Matching server endpoint in `server/src/modules/team/team.controller.ts`:

```typescript
@Get('by-user/:userId')
getTeamIdByUser(@Param('userId', ParseIntPipe) userId: number) {
  return this.teamService.getTeamIdByUser(userId)
}
```

And service:

```typescript
async getTeamIdByUser(userId: number) {
  const team = await this.prisma.teamProfile.findUnique({ where: { userId } })
  return { id: team?.id ?? null }
}
```

Also need to know the player's own `playerId`. Load once on `useLoad`:

```typescript
// existing code likely has a getMyPlayerProfile or equivalent
const mine = await getMyPlayer()
setMyPlayerId(mine?.id)
```

Check existing `app/src/services/player.service.ts` for the correct helper name.

- [ ] **Step 4: Render Custom Elem in message list**

Find the message render function in `room.tsx` (likely a map over `messages` that uses `ChatBubble`). Detect Custom Elem by `msg.type === TIM.TYPES.MSG_CUSTOM` and render `<ResumeMessageCard>` instead of `<ChatBubble>` when the payload has `type: 'resume_link' | 'status_image'`:

```tsx
function renderMessage(msg: any) {
  if (msg.type === TIM.TYPES.MSG_CUSTOM) {
    try {
      const payload = JSON.parse(msg.payload.data)
      if (payload?.type === 'resume_link' || payload?.type === 'status_image') {
        return <ResumeMessageCard payload={payload} />
      }
    } catch {
      // fall through to ChatBubble
    }
  }
  return <ChatBubble message={msg} isMine={msg.from === timUserId} />
}
```

Defensive: if parsing fails or type unknown, fall back to default rendering.

- [ ] **Step 5: Client-side gate (defensive)**

The server webhook is the authoritative gate, but for UX show the "等待对方回复" hint without waiting for the server's 102 error. Track the conversation state client-side:

```typescript
const [pendingGate, setPendingGate] = useState(false)

// Whenever messages load / update:
useEffect(() => {
  if (!messages.length || !myUserId) return
  const mine = messages.filter((m) => m.from === timUserId)
  const theirs = messages.filter((m) => m.from !== timUserId)
  // If we've sent ≥1 non-resume text and they've never replied → pending
  const iSentTextOnly = mine.length > 0 && mine.every((m) => m.type !== TIM.TYPES.MSG_CUSTOM || isResumeCustom(m))
  setPendingGate(theirs.length === 0 && iSentTextOnly)
}, [messages, timUserId])
```

Disable the text input (but leave the resume-send button enabled) while `pendingGate === true`, with placeholder "等待对方回复后才能继续聊天".

- [ ] **Step 6: Build + commit**

```bash
pnpm run build:weapp
git add app/src/pages/chat/room/room.tsx app/src/services/auth.service.ts app/src/services/team.service.ts server/src/modules/auth/auth.controller.ts server/src/modules/auth/auth.service.ts server/src/modules/team/team.controller.ts server/src/modules/team/team.service.ts
git commit -m "feat(app,server): chat room jobId passthrough + resume send + custom elem render"
```

---

## Phase 4 — App: 我的 → 投递 list

### Task 14: Applications list page

**Files:**
- Create: `app/src/pages/profile/applications/applications.tsx`
- Create: `app/src/pages/profile/applications/applications.config.ts`
- Create: `app/src/pages/profile/applications/applications.scss`
- Modify: `app/src/app.config.ts`
- Modify: `app/src/pages/profile/profile-grid-config.ts`

- [ ] **Step 1: `applications.config.ts`**

```typescript
export default definePageConfig({
  navigationBarTitleText: '我的投递',
})
```

- [ ] **Step 2: `applications.tsx`**

```tsx
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Empty } from '@nutui/nutui-react-taro'
import { getMyApplications } from '@/services/application.service'
import { useGuestGuard } from '@/utils/guestGuard'
import type { Application } from '@/types'
import './applications.scss'

export default function ApplicationsPage() {
  const [items, setItems] = useState<Application[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  useLoad(async () => {
    if (await checkGuest()) return
    const { items } = await getMyApplications()
    setItems(items)
    setLoaded(true)
  })

  const handleRowTap = (app: Application) => {
    if (app.conversationId) {
      Taro.navigateTo({
        url: `/pages/chat/room/room?conversationID=${encodeURIComponent(app.conversationId)}`,
      })
    }
  }

  if (!loaded) return <View className='applications__loading'>加载中…</View>

  if (items.length === 0) {
    return (
      <View className='applications'>
        <Empty title='还没有投递记录' description='去职位页找一份合适的机会' />
      </View>
    )
  }

  return (
    <View className='applications'>
      {items.map((app) => (
        <View key={app.id} className='applications__row' onClick={() => handleRowTap(app)}>
          <View className='applications__main'>
            <Text className='applications__title'>
              {app.job?.title ?? `直投 · ${app.team?.teamName ?? '-'}`}
            </Text>
            {app.job && (
              <Text className='applications__subtitle'>{app.team?.teamName}</Text>
            )}
          </View>
          <View className='applications__meta'>
            <Text className='applications__time'>{app.createdAt.slice(0, 10)}</Text>
            <Text className='applications__type'>
              {app.resumeType === 'profile_link' ? '完整档案' : '状态图'}
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}
```

- [ ] **Step 3: Styles**

```scss
.applications {
  padding: 24px;
  background: var(--tifo-background, #f7f5ee);
  min-height: 100vh;

  &__row {
    display: flex;
    justify-content: space-between;
    padding: 24px;
    background: var(--tifo-surface, #fff);
    border-radius: 16px;
    margin-bottom: 16px;
  }

  &__main {
    flex: 1;
  }

  &__title {
    display: block;
    font-size: 30px;
    font-weight: 600;
    color: var(--tifo-text-primary, #111);
    margin-bottom: 8px;
  }

  &__subtitle {
    font-size: 24px;
    color: var(--tifo-text-secondary, #666);
  }

  &__meta {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
  }

  &__time {
    font-size: 24px;
    color: var(--tifo-text-tertiary, #999);
  }

  &__type {
    font-size: 22px;
    padding: 2px 10px;
    background: var(--tifo-accent-soft, #fff4ed);
    color: var(--tifo-accent, #f4711a);
    border-radius: 6px;
  }

  &__loading {
    padding: 96px 0;
    text-align: center;
    color: var(--tifo-text-tertiary, #999);
  }
}
```

- [ ] **Step 4: Register page**

Open `app/src/app.config.ts`. Add under a suitable subpackage (e.g., create a new one for profile subpages or add to an existing `pages/profile/` if the structure allows):

```typescript
    {
      root: 'pages/profile/applications',
      pages: ['applications'],
    },
```

- [ ] **Step 5: Add to profile grid**

Open `app/src/pages/profile/profile-grid-config.ts`. Add a new entry in `PLAYER_MAIN_GRID`:

```typescript
  { key: 'applications', label: '我的投递', icon: IconBriefcase, action: 'navigate', url: '/pages/profile/applications/applications' },
```

Adjust icon to whichever is available in `tifo-icons.tsx`. Don't add to team grid — teams don't "投递".

- [ ] **Step 6: Build + commit**

```bash
pnpm run build:weapp
git add app/src/pages/profile/applications app/src/app.config.ts app/src/pages/profile/profile-grid-config.ts
git commit -m "feat(app): add 我的投递 list page"
```

---

## Phase 5 — Validation

### Task 15: Full build + test

- [ ] **Step 1: All tests**

```bash
# server/
pnpm test

# admin/
pnpm test:run

# app/
pnpm test
```

- [ ] **Step 2: Production builds**

```bash
# server/
pnpm run build

# admin/
pnpm build

# app/
pnpm run build:weapp
```

- [ ] **Step 3: Webhook local smoke (optional; requires ngrok or similar)**

See `server/docs/tencent-im-webhook-setup.md`.

- [ ] **Step 4: Mark P2 implemented in PRD**

Update `docs/product/prd-v3.md` 实施进度 section.

- [ ] **Step 5: Final commit**

```bash
git add docs/product/prd-v3.md
git commit -m "docs(prd): mark P2 applications + reply gate as implemented"
```

---

## Deferred

- HMAC signature verification on webhook (hardening)
- Admin panel view for `Application` records (team-side oversight)
- Bulk 撤回 / 删除 for applications
- "未读投递" badge count on 我的 grid
- Automatic rejection with reason — not in V3 MVP
- Team-owner view of `/applications/by-job/:id` inside the mini-program (endpoint exists; UI deferred to Follow-up)
- Multi-role user integration: the `roles` endpoint added in Task 13 is a simple shim; rewrite against `user_role_v2` when [multi-role spec](../superpowers/specs/2026-04-19-multi-role-user-design.md) lands.
