import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { ChatService, buildConversationId } from './chat.service';
import { ConversationStateService } from './conversation-state.service';
import { ChatGateway } from './chat.gateway';
import { PrismaService } from '../../prisma/prisma.service';
import { ContentSecurityService } from '../content-security/content-security.service';

describe('ChatService', () => {
  let service: ChatService;
  let prisma: {
    message: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
      groupBy: jest.Mock;
    };
    user: { findMany: jest.Mock; findUnique: jest.Mock };
  };
  let state: { allowMessage: jest.Mock };
  let gateway: { pushToUser: jest.Mock };

  beforeEach(() => {
    prisma = {
      message: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
        groupBy: jest.fn(),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({ id: 7 }),
      },
    };
    state = { allowMessage: jest.fn() };
    gateway = { pushToUser: jest.fn() };
    service = new ChatService(
      prisma as unknown as PrismaService,
      state as unknown as ConversationStateService,
      gateway as unknown as ChatGateway,
      { assertTextSafe: jest.fn() } as unknown as ContentSecurityService,
    );
  });

  describe('buildConversationId', () => {
    it('is order-independent and numeric-sorted', () => {
      expect(buildConversationId(7, 3)).toBe('C2C3_7');
      expect(buildConversationId(3, 7)).toBe('C2C3_7');
    });
  });

  describe('getConversations', () => {
    it('returns one entry per conversation with last message + unread count', async () => {
      prisma.message.groupBy
        .mockResolvedValueOnce([{ conversationId: 'C2C3_7', _max: { id: 5 } }]) // latest ids
        .mockResolvedValueOnce([
          { conversationId: 'C2C3_7', _count: { _all: 2 } },
        ]); // unread
      prisma.message.findMany.mockResolvedValue([
        {
          id: 5,
          conversationId: 'C2C3_7',
          senderId: 7,
          recipientId: 3,
          type: 'text',
          content: 'hi',
          createdAt: new Date(0),
        },
      ]);

      const list = await service.getConversations(3);
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ conversationId: 'C2C3_7', unreadCount: 2 });
      expect(list[0].counterpart.id).toBe(7);
      expect(list[0].lastMessage.id).toBe(5);
    });

    it('returns empty when the user has no messages', async () => {
      prisma.message.groupBy.mockResolvedValueOnce([]);
      const list = await service.getConversations(3);
      expect(list).toEqual([]);
    });

    describe('counterpart enrichment', () => {
      // Drive getConversations with one conversation whose counterpart (id 7)
      // is described by the given user.findMany row.
      async function counterpartFor(userRow: Record<string, unknown> | null) {
        prisma.message.groupBy
          .mockResolvedValueOnce([{ conversationId: 'C2C3_7', _max: { id: 5 } }])
          .mockResolvedValueOnce([]);
        prisma.message.findMany.mockResolvedValue([
          {
            id: 5,
            conversationId: 'C2C3_7',
            senderId: 7,
            recipientId: 3,
            type: 'text',
            content: 'hi',
            createdAt: new Date(0),
          },
        ]);
        prisma.user.findMany.mockResolvedValue(userRow ? [userRow] : []);
        const list = await service.getConversations(3);
        return list[0].counterpart;
      }

      it('uses the player real name + user avatar for a player', async () => {
        const c = await counterpartFor({
          id: 7,
          nickname: null,
          avatarUrl: 'https://wx/a.png',
          userType: 1,
          playerProfile: { id: 11, realName: '张三', isVerified: true },
          teamProfile: null,
        });
        expect(c).toMatchObject({
          id: 7,
          nickname: '张三',
          avatarUrl: 'https://wx/a.png',
          userType: 1,
          playerId: 11,
          teamId: null,
          isVerified: true,
        });
      });

      it('uses the team name + logo for a team', async () => {
        const c = await counterpartFor({
          id: 7,
          nickname: '微信昵称',
          avatarUrl: 'https://wx/a.png',
          userType: 2,
          playerProfile: null,
          teamProfile: { id: 22, teamName: '蓝队', logoUrl: '/uploads/logo.png', isVerified: true },
        });
        expect(c).toMatchObject({
          nickname: '蓝队',
          avatarUrl: '/uploads/logo.png',
          userType: 2,
          playerId: null,
          teamId: 22,
          isVerified: true,
        });
      });

      it('prefers the team identity for a multi-role user whose active role is team', async () => {
        const c = await counterpartFor({
          id: 7,
          nickname: null,
          avatarUrl: 'https://wx/a.png',
          userType: 2,
          playerProfile: { id: 11, realName: '张三', isVerified: false },
          teamProfile: { id: 22, teamName: '蓝队', logoUrl: '/uploads/logo.png', isVerified: true },
        });
        expect(c).toMatchObject({ nickname: '蓝队', avatarUrl: '/uploads/logo.png', playerId: 11, teamId: 22, isVerified: true });
      });

      it('prefers the player identity for a multi-role user whose active role is player', async () => {
        const c = await counterpartFor({
          id: 7,
          nickname: null,
          avatarUrl: 'https://wx/a.png',
          userType: 1,
          playerProfile: { id: 11, realName: '张三', isVerified: false },
          teamProfile: { id: 22, teamName: '蓝队', logoUrl: '/uploads/logo.png', isVerified: true },
        });
        expect(c).toMatchObject({ nickname: '张三', avatarUrl: 'https://wx/a.png', playerId: 11, teamId: 22, isVerified: false });
      });

      it('falls back to the user avatar when a team has no logo', async () => {
        const c = await counterpartFor({
          id: 7,
          nickname: null,
          avatarUrl: 'https://wx/a.png',
          userType: 2,
          playerProfile: null,
          teamProfile: { id: 22, teamName: '蓝队', logoUrl: null, isVerified: false },
        });
        expect(c.avatarUrl).toBe('https://wx/a.png');
      });

      it('falls back to a friendly placeholder when no profile or nickname exists', async () => {
        const c = await counterpartFor({
          id: 7,
          nickname: null,
          avatarUrl: null,
          userType: 0,
          playerProfile: null,
          teamProfile: null,
        });
        expect(c).toMatchObject({ nickname: '用户7', avatarUrl: '', playerId: null, teamId: null });
      });
    });
  });

  describe('getMessages', () => {
    it('rejects a non-participant', async () => {
      await expect(service.getMessages(99, 'C2C3_7')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('returns ascending messages with hasMore flag', async () => {
      // service requests take+1 (21) rows desc; simulate 21 to trigger hasMore
      const rows = Array.from({ length: 21 }, (_, i) => ({
        id: 21 - i,
        conversationId: 'C2C3_7',
        senderId: 3,
        recipientId: 7,
        type: 'text',
        content: `m${21 - i}`,
        createdAt: new Date(0),
      }));
      prisma.message.findMany.mockResolvedValue(rows);

      const page = await service.getMessages(3, 'C2C3_7');
      expect(page.hasMore).toBe(true);
      expect(page.messages).toHaveLength(20);
      // ascending by id
      expect(page.messages[0].id).toBeLessThan(page.messages[19].id);
      expect(page.counterpart.id).toBe(7);
    });

    it('returns readAt as Unix milliseconds', async () => {
      prisma.message.findMany.mockResolvedValue([
        {
          id: 1,
          conversationId: 'C2C3_7',
          senderId: 3,
          recipientId: 7,
          type: 'text',
          content: 'read',
          readAt: new Date(2000),
          createdAt: new Date(1000),
        },
        {
          id: 2,
          conversationId: 'C2C3_7',
          senderId: 7,
          recipientId: 3,
          type: 'text',
          content: 'unread',
          readAt: null,
          createdAt: new Date(3000),
        },
      ]);

      const page = await service.getMessages(3, 'C2C3_7');
      expect(page.messages.map((message) => message.readAt)).toEqual([
        null,
        2000,
      ]);
    });
  });

  describe('sendMessage', () => {
    it('blocks self-messaging', async () => {
      await expect(
        service.sendMessage(3, 3, 'text', 'hi'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a non-existent recipient', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.sendMessage(3, 999, 'text', 'hi'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(state.allowMessage).not.toHaveBeenCalled();
    });

    it('throws when the reply-gate denies the message', async () => {
      state.allowMessage.mockResolvedValue({ allow: false, reason: 'wait' });
      await expect(
        service.sendMessage(3, 7, 'text', 'hi'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it('persists and pushes to the recipient when allowed', async () => {
      state.allowMessage.mockResolvedValue({ allow: true });
      prisma.message.create.mockResolvedValue({
        id: 1,
        conversationId: 'C2C3_7',
        senderId: 3,
        recipientId: 7,
        type: 'text',
        content: 'hi',
        createdAt: new Date(1000),
      });

      const dto = await service.sendMessage(3, 7, 'text', 'hi');
      expect(dto).toMatchObject({ id: 1, senderId: 3, recipientId: 7, content: 'hi' });
      expect(dto.createdAt).toBe(1000);
      expect(dto.readAt).toBeNull();
      // Pushes to the recipient and to the sender's other devices.
      expect(gateway.pushToUser).toHaveBeenCalledWith(7, 'message', dto);
      expect(gateway.pushToUser).toHaveBeenCalledWith(3, 'message', dto);
    });
  });

  describe('markRead', () => {
    it('rejects a non-participant', async () => {
      await expect(service.markRead(99, 'C2C3_7')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.message.findFirst).not.toHaveBeenCalled();
    });

    it('does nothing when the recipient has no unread messages', async () => {
      prisma.message.findFirst.mockResolvedValue(null);

      await service.markRead(7, 'C2C3_7');

      expect(prisma.message.updateMany).not.toHaveBeenCalled();
      expect(gateway.pushToUser).not.toHaveBeenCalled();
    });

    it('updates through the last unread message and pushes one receipt', async () => {
      prisma.message.findFirst.mockResolvedValue({ id: 42 });
      prisma.message.updateMany.mockResolvedValue({ count: 2 });

      await service.markRead(7, 'C2C3_7');

      expect(prisma.message.findFirst).toHaveBeenCalledWith({
        where: { conversationId: 'C2C3_7', recipientId: 7, recipientRole: null, readAt: null },
        orderBy: { id: 'desc' },
        select: { id: true },
      });
      expect(prisma.message.updateMany).toHaveBeenCalledWith({
        where: {
          conversationId: 'C2C3_7',
          recipientId: 7,
          recipientRole: null,
          readAt: null,
          id: { lte: 42 },
        },
        data: { readAt: expect.any(Date) },
      });
      const readAt = prisma.message.updateMany.mock.calls[0][0].data.readAt;
      expect(gateway.pushToUser).toHaveBeenCalledWith(3, 'read', {
        conversationId: 'C2C3_7',
        readerId: 7,
        lastReadMessageId: 42,
        readAt: readAt.getTime(),
      });
    });

    it('does not push a duplicate receipt when another request updated first', async () => {
      prisma.message.findFirst.mockResolvedValue({ id: 42 });
      prisma.message.updateMany.mockResolvedValue({ count: 0 });

      await service.markRead(7, 'C2C3_7');

      expect(gateway.pushToUser).not.toHaveBeenCalled();
    });
  });
});
