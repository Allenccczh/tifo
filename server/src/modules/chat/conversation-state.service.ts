import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<AllowMessageResult> {
    // Atomic create-if-absent: avoids a findUnique→create race when two first
    // messages land concurrently (conversationId is the PK). On contention the
    // existing row is kept and returned by the subsequent findUnique.
    try {
      await db.conversationState.create({
        data: {
          conversationId,
          initiatorUserId: senderId,
          recipientUserId: recipientId,
          status: 'pending',
        },
      });
      return { allow: true };
    } catch (e) {
      if (!isUniqueConstraintError(e)) throw e;
      // Row already exists — fall through to the state-machine logic below.
    }

    const existing = await db.conversationState.findUnique({
      where: { conversationId },
    });
    if (!existing) {
      // Extremely unlikely (row vanished between create and read); allow.
      return { allow: true };
    }

    if (existing.status === 'active') {
      return { allow: true };
    }

    // pending
    if (senderId === existing.initiatorUserId) {
      if (opts.isResume) return { allow: true };
      return { allow: false, reason: 'Wait for reply' };
    }

    // recipient replies → activate
    await db.conversationState.update({
      where: { conversationId },
      data: { status: 'active', activatedAt: new Date() },
    });
    return { allow: true };
  }
}

/** Prisma raises P2002 on a unique-constraint (here the conversationId PK) violation. */
function isUniqueConstraintError(e: unknown): boolean {
  return (
    typeof e === 'object' &&
    e !== null &&
    (e as { code?: string }).code === 'P2002'
  );
}
