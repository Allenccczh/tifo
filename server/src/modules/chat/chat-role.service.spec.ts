import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { buildRoleConversationId, type ChatRole } from './chat-identity';

describe('role-scoped chat', () => {
  const user = (id: number) => ({
    id, isActive: true, userType: 2, nickname: `账号${id}`, avatarUrl: '/account.png',
    roleEntries: [{ role: 'player' }, { role: 'team' }],
    playerProfile: { id: id + 10, realName: `球员${id}`, isVerified: true },
    teamProfile: { id: id + 20, teamName: `球队${id}`, logoUrl: '/team.png', isVerified: false },
  });
  let prisma: any;
  let gateway: any;
  let state: any;
  let service: ChatService;
  const actor = { id: 3, activeRole: 'player' as const, roles: ['player', 'team'] as Array<'player' | 'team'> };
  const conversationId = 'C2Cv2_3_player_7_team';
  const row = (roles = true) => ({ id: 5, conversationId: roles ? conversationId : 'C2C3_7', senderId: 7, recipientId: 3, senderRole: roles ? 'team' : null, recipientRole: roles ? 'player' : null, type: 'text', content: 'hello', createdAt: new Date(0), readAt: null });

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(({ where }) => Promise.resolve(user(where.id))),
        findMany: jest.fn().mockResolvedValue([user(7)]),
      },
      message: {
        groupBy: jest.fn(), findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(({ data }) => Promise.resolve({ ...data, id: 9, createdAt: new Date(0), readAt: null })),
        findFirst: jest.fn().mockResolvedValue({ id: 5 }), updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    gateway = { pushToUser: jest.fn(), pushToIdentity: jest.fn() };
    state = { allowMessage: jest.fn().mockResolvedValue({ allow: true }) };
    service = new ChatService(prisma, state, gateway, { assertTextSafe: jest.fn() } as any, new ConfigService({ CHAT_ROLE_ISOLATION_ENABLED: 'true' }));
  });

  it('creates four distinct identities and uses the same id from either direction', async () => {
    const ids = new Set<string>();
    for (const mine of ['player', 'team'] as ChatRole[]) {
      for (const theirs of ['player', 'team'] as ChatRole[]) {
        const sent = await service.sendRoleMessage({ ...actor, activeRole: mine }, 7, theirs, 'text', 'hello');
        ids.add(sent.conversationId);
        expect(sent.senderRole).toBe(mine);
        expect(sent.recipientRole).toBe(theirs);
        expect(buildRoleConversationId({ id: 7, role: theirs }, { id: 3, role: mine })).toBe(sent.conversationId);
        expect(state.allowMessage).toHaveBeenCalledWith(sent.conversationId, 3, 7, { isResume: false });
      }
    }
    expect(ids.size).toBe(4);
    expect(gateway.pushToUser).not.toHaveBeenCalled();
    expect(gateway.pushToIdentity).toHaveBeenCalledWith(7, 'team', 'message', expect.objectContaining({ conversationId }));
  });

  it('filters both conversation participation and unread counts by the current role', async () => {
    prisma.message.groupBy.mockResolvedValueOnce([{ conversationId, _max: { id: 5 } }]).mockResolvedValueOnce([{ conversationId, _count: { _all: 2 } }]);
    prisma.message.findMany.mockResolvedValue([row()]);
    const list = await service.getRoleConversations(actor);
    expect(prisma.message.groupBy.mock.calls[0][0].where).toEqual({ OR: [{ senderId: 3, senderRole: 'player' }, { recipientId: 3, recipientRole: 'player' }] });
    expect(prisma.message.groupBy.mock.calls[1][0].where).toEqual({ recipientId: 3, recipientRole: 'player', readAt: null });
    expect(list[0].counterpart).toMatchObject({ role: 'team', nickname: '球队7', playerId: null, teamId: 27 });
    expect(list[0].unreadCount).toBe(2);
  });

  it('resolves ids on the server and pins the counterpart despite its last-active role', async () => {
    const page = await service.getRoleMessages(actor, { targetId: 7, targetRole: 'player' });
    expect(page).toMatchObject({ conversationId: 'C2Cv2_3_player_7_player', selfRole: 'player', isLegacy: false, counterpart: { role: 'player', nickname: '球员7', userType: 1, teamId: null } });
  });

  it('accepts profile-derived roles consistently with login role availability', async () => {
    prisma.user.findUnique.mockImplementation(({ where }: { where: { id: number } }) => Promise.resolve({ isActive: true, roleEntries: [], playerProfile: { id: where.id + 10 }, teamProfile: null }));
    await expect(service.sendRoleMessage(actor, 7, 'player', 'text', 'hello')).resolves.toMatchObject({ senderRole: 'player', recipientRole: 'player' });
  });

  it('does not expose another role or another account conversation', async () => {
    await expect(service.getRoleMessages({ ...actor, activeRole: 'team' }, { conversationId })).rejects.toThrow('当前身份无法访问');
    await expect(service.getRoleMessages({ ...actor, id: 9 }, { conversationId })).rejects.toThrow('当前身份无法访问');
    expect(prisma.message.findMany).not.toHaveBeenCalled();
  });

  it('rejects ambiguous targets, self messaging and unavailable roles', async () => {
    await expect(service.getRoleMessages(actor, { conversationId, targetId: 7, targetRole: 'team' })).rejects.toThrow('一种会话定位');
    await expect(service.sendRoleMessage(actor, 3, 'team', 'text', 'hello')).rejects.toThrow('自己的账号');
    prisma.user.findUnique.mockResolvedValue({ isActive: true, roleEntries: [{ role: 'player' }] });
    await expect(service.sendRoleMessage(actor, 7, 'team', 'text', 'hello')).rejects.toThrow('身份不可用');
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('keeps legacy history account-scoped without role labels or unread counts', async () => {
    prisma.message.groupBy.mockResolvedValue([{ conversationId: 'C2C3_7', _max: { id: 5 } }]);
    prisma.message.findMany.mockResolvedValue([row(false)]);
    const list = await service.getRoleConversations(actor, 'legacy');
    expect(prisma.message.groupBy).toHaveBeenCalledTimes(1);
    expect(list[0]).toMatchObject({ isLegacy: true, unreadCount: 0, counterpart: { nickname: '账号7', role: null, isVerified: false, playerId: null, teamId: null } });
    const page = await service.getRoleMessages({ ...actor, activeRole: 'team' }, { conversationId: 'C2C3_7' });
    expect(page.isLegacy).toBe(true);
    expect(page.messages[0].senderRole).toBeNull();
    await expect(service.getRoleMessages({ ...actor, id: 9 }, { conversationId: 'C2C3_7' })).rejects.toThrow('无权');
    await expect(service.markRoleRead(actor, 'C2C3_7')).rejects.toThrow();
  });

  it('marks only the selected role read and pushes its receipt to the correct identity', async () => {
    await service.markRoleRead(actor, conversationId);
    expect(prisma.message.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { conversationId, recipientId: 3, recipientRole: 'player', readAt: null, id: { lte: 5 } } }));
    expect(gateway.pushToIdentity).toHaveBeenCalledWith(7, 'team', 'read', expect.objectContaining({ readerId: 3, readerRole: 'player' }));
    await expect(service.markRoleRead({ ...actor, activeRole: 'team' }, conversationId)).rejects.toThrow('当前身份无法访问');
  });

  it('refuses all old endpoints when the cutover is enabled', async () => {
    for (const call of [() => service.getConversations(3), () => service.getMessages(3, 'C2C3_7'), () => service.sendMessage(3, 7, 'text', 'hi'), () => service.markRead(3, 'C2C3_7')]) {
      try { await call(); throw new Error('must refuse legacy protocol'); }
      catch (error) { expect((error as any).getStatus()).toBe(426); }
    }
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('keeps old-protocol queries away from role messages before cutover', async () => {
    service = new ChatService(prisma, state, gateway, { assertTextSafe: jest.fn() } as any, new ConfigService({ CHAT_ROLE_ISOLATION_ENABLED: 'false' }));
    prisma.message.groupBy.mockResolvedValue([]);
    await service.getConversations(3);
    expect(prisma.message.groupBy.mock.calls[0][0].where).toEqual({ OR: [{ senderId: 3, senderRole: null }, { recipientId: 3, recipientRole: null }] });
  });
});
