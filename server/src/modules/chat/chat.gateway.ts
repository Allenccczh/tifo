import { Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { IncomingMessage } from 'http';
import { WebSocket } from 'ws';
import { PrismaService } from '../../prisma/prisma.service';
import { hasChatRole, isChatRole, type ChatRole } from './chat-identity';
import { roleIsolationEnabled } from './chat-policy';
import type { JwtPayload } from '../auth/jwt.strategy';
import { normalizeTokenRole } from '../../common/roles';

interface AuthedSocket extends WebSocket {
  userId?: number;
  role?: ChatRole;
  supportsAgent?: boolean;
  isAlive?: boolean;
}

/**
 * Native-ws gateway for the self-hosted IM.
 *
 * - Clients connect to `/ws/chat?token=<jwt>` (Taro.connectSocket in the app).
 * - Connections are authenticated via the JWT passed as a query param, since
 *   the WeChat Mini Program socket API cannot set custom headers reliably.
 * - The gateway only pushes server → client; sending happens over REST.
 */
@WebSocketGateway({ path: '/ws/chat' })
export class ChatGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  private readonly logger = new Logger('ChatGateway');
  private readonly clients = new Map<number, Set<AuthedSocket>>();
  private heartbeat?: ReturnType<typeof setInterval>;
  private checkingClients = false;

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async handleConnection(
    client: AuthedSocket,
    req: IncomingMessage,
  ): Promise<void> {
    const params = new URL(req.url ?? '', 'http://localhost').searchParams;
    const protocol = params.get('protocol');
    if (protocol !== '2' && roleIsolationEnabled(this.config)) {
      client.close(4006, '请更新小程序后使用聊天');
      return;
    }
    const identity = await this.authenticate(req, protocol === '2');
    if (!identity || (identity.role === 'agent' && params.get('agent') !== '1')) {
      client.close(4001, 'Unauthorized');
      return;
    }
    const { id: userId, role } = identity;
    if (client.readyState !== WebSocket.OPEN) return;
    client.userId = userId;
    client.role = role;
    client.supportsAgent = params.get('agent') === '1';
    client.isAlive = true;
    client.on('pong', () => {
      client.isAlive = true;
    });
    client.on('message', (raw) => {
      // App-level keepalive: reply to JSON ping frames.
      try {
        const msg = JSON.parse(raw.toString());
        if (msg?.event === 'ping') {
          client.send(JSON.stringify({ event: 'pong' }));
        }
      } catch {
        /* ignore non-JSON frames */
      }
    });

    let set = this.clients.get(userId);
    if (!set) {
      set = new Set();
      this.clients.set(userId, set);
    }
    set.add(client);
  }

  handleDisconnect(client: AuthedSocket): void {
    const userId = client.userId;
    if (userId == null) return;
    const set = this.clients.get(userId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) this.clients.delete(userId);
  }

  hasActiveConnection(userId: number): boolean {
    for (const client of this.clients.get(userId) ?? []) {
      if (client.readyState === WebSocket.OPEN) return true;
    }
    return false;
  }

  /** Push an event frame to every live socket of a user. */
  pushToUser(userId: number, event: string, data: unknown): void {
    this.push(userId, event, data);
  }

  pushToIdentity(userId: number, role: ChatRole, event: string, data: unknown): void {
    this.push(userId, event, data, role);
  }

  private push(userId: number, event: string, data: unknown, role?: ChatRole): void {
    const set = this.clients.get(userId);
    if (!set) return;
    const conversationId = (data as { conversationId?: string } | undefined)?.conversationId;
    const agentEvent = role === 'agent' || conversationId?.includes('_agent');
    const frame = JSON.stringify({ event, data });
    for (const client of set) {
      if (client.readyState === WebSocket.OPEN && client.role === role && (!agentEvent || client.supportsAgent)) {
        try {
          client.send(frame);
        } catch {
          /* ignore broken socket; heartbeat will clean it up */
        }
      }
    }
  }

  onModuleInit(): void {
    this.heartbeat = setInterval(
      () =>
        void this.checkClients().catch((error) =>
          this.logger.error('Chat connection validation failed', error),
        ),
      30000,
    );
  }

  onModuleDestroy(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
  }

  private async checkClients(): Promise<void> {
    if (this.checkingClients) return;
    this.checkingClients = true;
    try {
      const entries = [...this.clients.entries()];
      if (!entries.length) return;
      const activeUsers = new Map(
        (
          await this.prisma.user.findMany({
            where: {
              id: { in: entries.map(([userId]) => userId) },
              isActive: true,
            },
            select: { id: true, roleEntries: { select: { role: true } }, playerProfile: { select: { id: true } }, teamProfile: { select: { id: true } }, agentProfile: { select: { id: true } } },
          })
        ).map(user => [user.id, user]),
      );
      for (const [userId, set] of entries) {
        for (const client of set) {
          const user = activeUsers.get(userId);
          if (!user || !client.isAlive || (client.role && !hasChatRole(user, client.role))) {
            client.terminate();
            set.delete(client);
            continue;
          }
          client.isAlive = false;
          try {
            client.ping();
          } catch {
            /* ignore */
          }
        }
        if (!set.size && this.clients.get(userId) === set) {
          this.clients.delete(userId);
        }
      }
    } finally {
      this.checkingClients = false;
    }
  }

  private async authenticate(req: IncomingMessage, roleScoped: boolean): Promise<{ id: number; role?: ChatRole } | null> {
    try {
      const url = new URL(req.url ?? '', 'http://localhost');
      const token = url.searchParams.get('token');
      if (!token) return null;
      const payload = this.jwtService.verify<JwtPayload>(token);
      if (!payload?.sub) return null;
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { isActive: true, roleEntries: { select: { role: true } }, playerProfile: { select: { id: true } }, teamProfile: { select: { id: true } }, agentProfile: { select: { id: true } } },
      });
      if (!user?.isActive) return null;
      if (!roleScoped) return { id: payload.sub };
      const { activeRole: role, roles } = normalizeTokenRole(payload);
      if (!isChatRole(role) || !hasChatRole(user, role)) return null;
      if (!roles.includes(role)) return null;
      return { id: payload.sub, role };
    } catch {
      return null;
    }
  }
}
