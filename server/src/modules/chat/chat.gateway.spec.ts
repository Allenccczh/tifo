import type { IncomingMessage } from 'http';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatGateway } from './chat.gateway';
import { WebSocket } from 'ws';
import { ConfigService } from '@nestjs/config';

describe('ChatGateway', () => {
  const jwt = { verify: jest.fn() };
  const prisma = {
    user: { findUnique: jest.fn(), findMany: jest.fn() },
  };
  const gateway = new ChatGateway(
    jwt as unknown as JwtService,
    prisma as unknown as PrismaService,
  );
  const request = { url: '/ws/chat?token=test-token' } as IncomingMessage;

  beforeEach(() => {
    jest.clearAllMocks();
    (gateway as any).clients.clear();
    (gateway as any).checkingClients = false;
  });

  it('delivers frames only to the target role, isolating the legacy socket', async () => {
    prisma.user.findUnique.mockResolvedValue({ isActive: true, roleEntries: [{ role: 'player' }, { role: 'team' }] });
    const clients: any[] = [];
    for (const role of ['player', 'team', undefined]) {
      jwt.verify.mockReturnValue({ sub: 7, activeRole: role, roles: ['player', 'team'] });
      const client = { close: jest.fn(), on: jest.fn(), send: jest.fn(), readyState: WebSocket.OPEN } as any;
      await gateway.handleConnection(client, { url: `/ws/chat?token=test${role ? '&protocol=2' : ''}` } as IncomingMessage);
      clients.push(client);
    }
    gateway.pushToIdentity(7, 'player', 'message', { content: 'player only' });
    expect(clients[0].send).toHaveBeenCalledTimes(1);
    expect(clients[1].send).not.toHaveBeenCalled();
    expect(clients[2].send).not.toHaveBeenCalled();
    gateway.pushToUser(7, 'message', { content: 'legacy only' });
    expect(clients[0].send).toHaveBeenCalledTimes(1);
    expect(clients[2].send).toHaveBeenCalledTimes(1);
  });

  it('rejects old sockets after cutover and ungranted v2 roles', async () => {
    const enabled = new ChatGateway(jwt as any, prisma as any, new ConfigService({ CHAT_ROLE_ISOLATION_ENABLED: 'true' }));
    const old = { close: jest.fn() } as any;
    await enabled.handleConnection(old, request);
    expect(old.close).toHaveBeenCalledWith(4006, '请更新小程序后使用聊天');
    jwt.verify.mockReturnValue({ sub: 7, activeRole: 'team' });
    prisma.user.findUnique.mockResolvedValue({ isActive: true, roleEntries: [{ role: 'player' }] });
    const client = { close: jest.fn() } as any;
    await enabled.handleConnection(client, { url: '/ws/chat?token=test&protocol=2' } as IncomingMessage);
    expect(client.close).toHaveBeenCalledWith(4001, 'Unauthorized');
  });

  it.each([[1, 'player'], [2, 'team']])('allows an upgraded v2 client to reuse legacy userType=%s tokens', async (userType, role) => {
    jwt.verify.mockReturnValue({ sub: 7, userType });
    prisma.user.findUnique.mockResolvedValue({ isActive: true, roleEntries: [{ role }] });
    const client = { close: jest.fn(), on: jest.fn(), readyState: WebSocket.OPEN } as any;
    await gateway.handleConnection(client, { url: '/ws/chat?token=old-token&protocol=2' } as IncomingMessage);
    expect(client.role).toBe(role);
    expect(client.close).not.toHaveBeenCalled();
  });

  it('terminates a role socket when that role is revoked', async () => {
    const player = { isAlive: true, role: 'player', terminate: jest.fn(), ping: jest.fn() };
    const team = { isAlive: true, role: 'team', terminate: jest.fn(), ping: jest.fn() };
    (gateway as any).clients.set(7, new Set([player, team]));
    prisma.user.findMany.mockResolvedValue([{ id: 7, roleEntries: [{ role: 'team' }] }]);
    await (gateway as any).checkClients();
    expect(player.terminate).toHaveBeenCalled();
    expect(team.terminate).not.toHaveBeenCalled();
  });

  it('accepts an active user', async () => {
    jwt.verify.mockReturnValue({ sub: 7 });
    prisma.user.findUnique.mockResolvedValue({ isActive: true });
    const client = {
      close: jest.fn(),
      on: jest.fn(),
      readyState: WebSocket.OPEN,
    } as any;

    await gateway.handleConnection(client, request);

    expect(client.userId).toBe(7);
    expect(client.close).not.toHaveBeenCalled();
  });

  it('reports an account connected only while it has an open authenticated socket', async () => {
    jwt.verify.mockReturnValue({ sub: 7 });
    prisma.user.findUnique.mockResolvedValue({ isActive: true });
    const first = { close: jest.fn(), on: jest.fn(), readyState: WebSocket.OPEN as number };
    const second = { ...first };
    for (const client of [first, second]) {
      await gateway.handleConnection(client as unknown as WebSocket, request);
    }

    expect(gateway.hasActiveConnection(7)).toBe(true);
    expect(gateway.hasActiveConnection(17)).toBe(false);
    gateway.handleDisconnect(first as unknown as WebSocket);
    expect(gateway.hasActiveConnection(7)).toBe(true);
    second.readyState = WebSocket.CLOSING;
    expect(gateway.hasActiveConnection(7)).toBe(false);
  });

  it.each([null, { isActive: false }])(
    'rejects a missing or inactive user',
    async (user) => {
      jwt.verify.mockReturnValue({ sub: 17 });
      prisma.user.findUnique.mockResolvedValue(user);
      const client = { close: jest.fn() } as any;

      await gateway.handleConnection(client, request);

      expect(client.close).toHaveBeenCalledWith(4001, 'Unauthorized');
    },
  );

  it('does not register a socket closed during authentication', async () => {
    jwt.verify.mockReturnValue({ sub: 7 });
    let resolveUser!: (user: { isActive: boolean }) => void;
    prisma.user.findUnique.mockReturnValue(
      new Promise((resolve) => {
        resolveUser = resolve;
      }),
    );
    const client = {
      close: jest.fn(),
      readyState: WebSocket.OPEN,
    } as any;

    const pending = gateway.handleConnection(client, request);
    client.readyState = WebSocket.CLOSED;
    resolveUser({ isActive: true });
    await pending;

    expect(client.userId).toBeUndefined();
    expect((gateway as any).clients.has(7)).toBe(false);
  });

  it('terminates live connections after their user is disabled', async () => {
    const client = {
      isAlive: true,
      terminate: jest.fn(),
      ping: jest.fn(),
    };
    (gateway as any).clients.set(17, new Set([client]));
    prisma.user.findMany.mockResolvedValue([]);

    await (gateway as any).checkClients();

    expect(client.terminate).toHaveBeenCalled();
    expect((gateway as any).clients.has(17)).toBe(false);
  });

  it('does not terminate a user connected during a heartbeat query', async () => {
    const existing = {
      isAlive: true,
      terminate: jest.fn(),
      ping: jest.fn(),
    };
    const connectedDuringQuery = {
      isAlive: true,
      terminate: jest.fn(),
      ping: jest.fn(),
    };
    (gateway as any).clients.set(7, new Set([existing]));
    let resolveUsers!: (users: { id: number }[]) => void;
    prisma.user.findMany.mockReturnValue(
      new Promise((resolve) => {
        resolveUsers = resolve;
      }),
    );

    const pending = (gateway as any).checkClients();
    (gateway as any).clients.set(17, new Set([connectedDuringQuery]));
    resolveUsers([{ id: 7 }]);
    await pending;

    expect(connectedDuringQuery.terminate).not.toHaveBeenCalled();
    expect((gateway as any).clients.has(17)).toBe(true);
  });

  it('does not overlap heartbeat checks', async () => {
    const client = {
      isAlive: true,
      terminate: jest.fn(),
      ping: jest.fn(),
    };
    (gateway as any).clients.set(7, new Set([client]));
    let resolveUsers!: (users: { id: number }[]) => void;
    prisma.user.findMany.mockReturnValue(
      new Promise((resolve) => {
        resolveUsers = resolve;
      }),
    );

    const first = (gateway as any).checkClients();
    await (gateway as any).checkClients();
    resolveUsers([{ id: 7 }]);
    await first;

    expect(prisma.user.findMany).toHaveBeenCalledTimes(1);
    expect(client.terminate).not.toHaveBeenCalled();
    expect(client.ping).toHaveBeenCalledTimes(1);
  });
});
