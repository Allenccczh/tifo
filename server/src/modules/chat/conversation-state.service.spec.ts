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
    const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

    it('creates pending state and allows on first message', async () => {
      prisma.conversationState.create.mockResolvedValue({ status: 'pending' });

      const result = await service.allowMessage('C2C_userA_userB', 1, 2);

      expect(prisma.conversationState.create).toHaveBeenCalled();
      expect(prisma.conversationState.findUnique).not.toHaveBeenCalled();
      expect(result).toEqual({ allow: true });
    });

    it('falls back to state machine when the row already exists (P2002)', async () => {
      prisma.conversationState.create.mockRejectedValue(p2002);
      prisma.conversationState.findUnique.mockResolvedValue({
        conversationId: 'C',
        initiatorUserId: 1,
        recipientUserId: 2,
        status: 'pending',
      });

      const result = await service.allowMessage('C', 1, 2);

      expect(result).toEqual({ allow: false, reason: 'Wait for reply' });
    });

    it('rethrows non-unique create errors', async () => {
      prisma.conversationState.create.mockRejectedValue(new Error('db down'));
      await expect(service.allowMessage('C', 1, 2)).rejects.toThrow('db down');
    });

    it('denies subsequent message from initiator while pending', async () => {
      prisma.conversationState.create.mockRejectedValue(p2002);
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
      prisma.conversationState.create.mockRejectedValue(p2002);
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
      prisma.conversationState.create.mockRejectedValue(p2002);
      prisma.conversationState.findUnique.mockResolvedValue({
        status: 'active',
      });

      const result = await service.allowMessage('C', 1, 2);

      expect(result).toEqual({ allow: true });
    });

    it('allows resume messages to bypass pending gate', async () => {
      prisma.conversationState.create.mockRejectedValue(p2002);
      prisma.conversationState.findUnique.mockResolvedValue({
        initiatorUserId: 1,
        status: 'pending',
      });

      const result = await service.allowMessage('C', 1, 2, { isResume: true });

      expect(result).toEqual({ allow: true });
    });
  });
});
