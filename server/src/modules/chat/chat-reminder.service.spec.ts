import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { PrismaService } from '../../prisma/prisma.service';
import { WechatService } from '../auth/wechat.service';
import { ChatGateway } from './chat.gateway';
import { ChatReminderService } from './chat-reminder.service';

describe('ChatReminderService delivery', () => {
  const now = new Date('2026-11-25T00:00:00Z');
  const foreground = { backgroundAt: null, lastReportedAt: now };
  const stale = { backgroundAt: null, lastReportedAt: new Date(now.getTime() - 75_000) };
  const background = { backgroundAt: now, lastReportedAt: now };
  const input = {
    senderId: 1, senderRole: 'player', recipientId: 7, recipientRole: 'team',
    conversationId: 'C2Cv2_1_player_7_team', type: 'text' as const, content: 'Hello',
  };
  const message = { ...input, id: 42, createdAt: now };

  function setup(supportsAgent = false) {
    const grant = { grantedAt: now, firstMessageId: null, dueAt: null, sendingAt: null, supportsAgent };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 7 }]),
      chatReminder: {
        findUnique: jest.fn().mockResolvedValue(grant),
        update: jest.fn(), updateMany: jest.fn(), findMany: jest.fn(),
      },
      chatReminderDevice: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn() },
      message: { create: jest.fn().mockResolvedValue(message), findFirst: jest.fn() },
    };
    const prisma = { ...tx, $transaction: jest.fn((run) => run(tx)) };
    const config = new ConfigService({ CHAT_REMINDER_TEMPLATE_ID: 'test-template', CHAT_REMINDER_MODE: 'trial' });
    const gateway = { hasActiveConnection: jest.fn() };
    const token = { enabled: true, getAccessToken: jest.fn().mockResolvedValue('test-token') };
    const service = new ChatReminderService(
      prisma as unknown as PrismaService, config, {} as WechatService,
      token as unknown as WechatAccessTokenService, gateway as unknown as ChatGateway,
    );
    return { service, tx, gateway, grant };
  }

  it.each([
    { title: 'foreground device with a socket', devices: [foreground], connected: true, enqueue: false },
    { title: 'foreground device temporarily disconnected', devices: [foreground], connected: false, enqueue: false },
    { title: 'another device in the foreground', devices: [background, foreground], connected: false, enqueue: false },
    { title: 'all devices in the background with an open socket', devices: [background], connected: true, enqueue: true },
    { title: 'no report and an open socket', devices: [], connected: true, enqueue: false },
    { title: 'no report and no open socket', devices: [], connected: false, enqueue: true },
    { title: 'stale foreground report and an open socket', devices: [stale], connected: true, enqueue: false },
    { title: 'stale foreground report and no open socket', devices: [stale, background], connected: false, enqueue: true },
    { title: 'legacy foreground report and no open socket', devices: [{ ...stale, lastReportedAt: null }], connected: false, enqueue: false },
  ])('decides on insertion for $title', async ({ devices, connected, enqueue }) => {
    const { service, tx, gateway } = setup();
    tx.chatReminderDevice.findMany.mockResolvedValue(devices);
    gateway.hasActiveConnection.mockReturnValue(connected);

    await expect(service.saveMessage(input)).resolves.toBe(message);

    if (enqueue) {
      expect(tx.chatReminder.update).toHaveBeenCalledWith(expect.objectContaining({
        data: { firstMessageId: message.id, dueAt: message.createdAt },
      }));
    } else {
      expect(tx.chatReminder.update).not.toHaveBeenCalled();
    }
  });

  it.each([
    { senderRole: 'agent', recipientRole: 'team', supportsAgent: false },
    { senderRole: 'agent', recipientRole: 'team', supportsAgent: true },
    { senderRole: 'player', recipientRole: 'agent', supportsAgent: false },
    { senderRole: 'player', recipientRole: 'agent', supportsAgent: true },
  ])('queues $senderRole-to-$recipientRole reminders when agent support is $supportsAgent', async ({
    senderRole, recipientRole, supportsAgent,
  }) => {
    const { service, tx } = setup(supportsAgent);
    tx.chatReminderDevice.findMany.mockResolvedValue([background]);

    await service.saveMessage({ ...input, senderRole, recipientRole });

    expect(tx.chatReminder.update).toHaveBeenCalledTimes(Number(supportsAgent));
  });

  it('does not queue a foreground message when the user later reports background', async () => {
    const { service, tx } = setup();
    tx.chatReminderDevice.findMany.mockResolvedValue([foreground]);
    await service.saveMessage(input);
    await service.reportPresence(7, { deviceId: 'device-1', sequence: 2, foreground: false }, true);
    expect(tx.chatReminder.update).not.toHaveBeenCalled();
    expect(tx.chatReminder.updateMany).not.toHaveBeenCalled();
  });

  it.each([true, false])('stores an expiry timestamp only for renewable presence (%s)', async (renewable) => {
    const { service, tx } = setup();
    await service.reportPresence(7, { deviceId: 'device-1', sequence: 2, foreground: true }, renewable);
    expect(tx.chatReminderDevice.upsert).toHaveBeenCalledWith(expect.objectContaining({
      update: { sequence: 2, backgroundAt: null, lastReportedAt: renewable ? expect.any(Date) : null },
    }));
  });

  it('sends the queued message after a return to foreground and a read receipt', async () => {
    jest.useFakeTimers({ now });
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValue({ json: async () => ({ errcode: 0 }) } as Response);
    const { service, tx, grant } = setup();
    tx.chatReminderDevice.findMany.mockResolvedValue([background]);
    try {
      await service.saveMessage(input);
      await service.reportPresence(7, { deviceId: 'device-1', sequence: 2, foreground: true }, true);
      tx.chatReminder.findUnique.mockResolvedValue({
        ...grant, firstMessageId: message.id, dueAt: now, user: { openid: 'bound-user', isActive: true },
      });
      tx.chatReminder.findMany.mockResolvedValue([{ userId: 7 }]);
      tx.message.findFirst.mockResolvedValue({ ...message, readAt: now });
      service.onModuleInit();
      await jest.advanceTimersByTimeAsync(500);

      expect(tx.chatReminderDevice.findMany).toHaveBeenCalledTimes(1);
      expect(tx.message.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: {
          id: message.id, recipientId: 7, recipientRole: { not: null },
          AND: [{ senderRole: { not: 'agent' } }, { recipientRole: { not: 'agent' } }],
        },
      }));
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(tx.chatReminder.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.chatReminder.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ lastOutcome: 'sent', grantedAt: null, lastSentMessageId: message.id }),
      }));
    } finally {
      service.onModuleDestroy();
      fetch.mockRestore();
      jest.useRealTimers();
    }
  });
});
