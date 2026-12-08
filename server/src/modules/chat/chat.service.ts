import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { ConversationStateService } from './conversation-state.service';
import { ChatGateway } from './chat.gateway';
import { ChatReminderService } from './chat-reminder.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import type { GetRoleMessagesDto, MessageType } from './dto/chat.dto';
import { acceptingAgentJob } from '../job/job-publication';
import { roleToUserType } from '../../common/roles';
import { actorIdentity, buildRoleConversationId, hasChatRole, roleCounterpart, type ChatActor, type ChatIdentity, type ChatRole } from './chat-identity';
import { requireLegacyChat } from './chat-policy';

export interface ChatMessageDto {
  id: number;
  conversationId: string;
  senderId: number;
  recipientId: number;
  senderRole: ChatRole | null;
  recipientRole: ChatRole | null;
  type: MessageType;
  content: string;
  readAt: number | null; // epoch ms
  createdAt: number; // epoch ms
}

export interface ChatReadReceiptDto {
  conversationId: string;
  readerId: number;
  readerRole?: ChatRole;
  lastReadMessageId: number;
  readAt: number; // epoch ms
}

interface MessageRow {
  id: number;
  conversationId: string;
  senderId: number;
  recipientId: number;
  senderRole?: string | null;
  recipientRole?: string | null;
  type: string;
  content: string;
  readAt: Date | null;
  createdAt: Date;
}

export interface Counterpart {
  id: number;
  role?: ChatRole | null;
  nickname: string;
  avatarUrl: string;
  isVerified: boolean;
  userType: number; // v2 conversation role (1 player / 2 team), or 0 for legacy history
  playerId: number | null; // PlayerProfile.id, for opening the player detail page
  agentId?: number | null;
  teamId: number | null; // TeamProfile.id, for opening the team detail page
}

interface CounterpartRow {
  id: number;
  nickname: string | null;
  avatarUrl: string | null;
  userType: number;
  playerProfile: { id: number; realName: string; isVerified: boolean } | null;
  teamProfile: { id: number; teamName: string; logoUrl: string | null; isVerified: boolean } | null;
  agentProfile?: { id: number; name: string; auditStatus: number } | null;
}

/** Deterministic 1:1 conversation id from two user ids. */
export function buildConversationId(a: number, b: number): string {
  const [min, max] = a < b ? [a, b] : [b, a];
  return `C2C${min}_${max}`;
}

function parseConversationId(id: string): [number, number] {
  const m = /^C2C(\d+)_(\d+)$/.exec(id);
  if (!m) throw new BadRequestException('Invalid conversationId');
  return [Number(m[1]), Number(m[2])];
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: ConversationStateService,
    private readonly gateway: ChatGateway,
    private readonly contentSecurity: ContentSecurityService,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly reminders?: ChatReminderService,
  ) {}

  async getConversations(userId: number) {
    requireLegacyChat(this.config);
    return this.listConversations(userId, 'compat');
  }

  async getRoleConversations(actor: ChatActor, scope: 'role' | 'legacy' = 'role', includeAgent = true) {
    if (scope === 'legacy') return this.listConversations(actor.id, 'legacy');
    const identity = actorIdentity(actor);
    if (!includeAgent && identity.role === 'agent') return [];
    await this.requireIdentity(identity);
    return this.listConversations(actor.id, identity.role, includeAgent);
  }

  private async listConversations(userId: number, scope: 'compat' | 'legacy' | ChatRole, includeAgent = true) {
    const role = scope === 'compat' || scope === 'legacy' ? null : scope;
    const participants = !includeAgent && role ? { AND: [{ senderRole: { not: 'agent' } }, { recipientRole: { not: 'agent' } }] } : {};
    // Latest message id per conversation (bounded by #conversations, not total messages).
    const latest = await this.prisma.message.groupBy({
      by: ['conversationId'],
      where: { ...participants, OR: [{ senderId: userId, senderRole: role }, { recipientId: userId, recipientRole: role }] },
      _max: { id: true },
    });
    const latestIds = latest
      .map((g) => g._max.id)
      .filter((id): id is number => id != null);
    if (latestIds.length === 0) return [];

    // Unread counts per conversation (single grouped query).
    const unread = scope === 'legacy' ? [] : await this.prisma.message.groupBy({
      by: ['conversationId'],
      where: { ...participants, recipientId: userId, recipientRole: role, readAt: null },
      _count: { _all: true },
    });
    const unreadMap = new Map(
      unread.map((g) => [g.conversationId, g._count._all]),
    );

    const lastMessages = await this.prisma.message.findMany({
      where: { id: { in: latestIds } },
      orderBy: { id: 'desc' },
    });

    const counterpartIds = [
      ...new Set(
        lastMessages.map((m) =>
          m.senderId === userId ? m.recipientId : m.senderId,
        ),
      ),
    ];
    const userMap = await this.loadCounterparts(counterpartIds, scope !== 'compat');

    return lastMessages.map((m) => {
      const counterpartId = m.senderId === userId ? m.recipientId : m.senderId;
      return {
        conversationId: m.conversationId,
        counterpart: this.toCounterpart(counterpartId, userMap, scope === 'compat' ? undefined : (m.senderId === userId ? m.recipientRole : m.senderRole) as ChatRole | null),
        isLegacy: role === null,
        lastMessage: this.toDto(m),
        unreadCount: unreadMap.get(m.conversationId) ?? 0,
      };
    });
  }

  async getMessages(
    userId: number,
    conversationId: string,
    before?: number,
    limit = 20,
  ) {
    requireLegacyChat(this.config);
    const [a, b] = parseConversationId(conversationId);
    if (userId !== a && userId !== b) {
      throw new ForbiddenException('Not a participant of this conversation');
    }
    const counterpartId = userId === a ? b : a;
    return this.readMessages(conversationId, counterpartId, undefined, before, limit);
  }

  async getRoleMessages(actor: ChatActor, query: GetRoleMessagesDto, includeAgent = true) {
    if (query.conversationId && (query.targetId != null || query.targetRole != null)) {
      throw new BadRequestException('请只提供一种会话定位方式');
    }
    if (query.conversationId?.startsWith('C2C') && !query.conversationId.startsWith('C2Cv2_')) {
      const [a, b] = parseConversationId(query.conversationId);
      if (actor.id !== a && actor.id !== b) throw new ForbiddenException('无权查看该历史会话');
      return this.readMessages(query.conversationId, actor.id === a ? b : a, null, query.before, query.limit);
    }
    const identity = actorIdentity(actor);
    await this.requireIdentity(identity);
    let target: ChatIdentity;
    let conversationId: string;
    if (query.conversationId) {
      conversationId = query.conversationId;
      target = roleCounterpart(identity, conversationId);
    } else {
      if (query.targetId == null || !query.targetRole) throw new BadRequestException('请指定聊天对象和身份');
      target = { id: query.targetId, role: query.targetRole };
      await this.requireIdentity(target);
      conversationId = buildRoleConversationId(identity, target);
    }
    if (!includeAgent && (identity.role === 'agent' || target.role === 'agent')) {
      throw new NotFoundException('请更新小程序后查看经纪会话');
    }
    const page = await this.readMessages(conversationId, target.id, target.role, query.before, query.limit);
    return { ...page, selfRole: identity.role };
  }

  private async readMessages(conversationId: string, counterpartId: number, role: ChatRole | null | undefined, before?: number, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 50);

    const rows = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...(role == null ? { senderRole: null, recipientRole: null } : {}),
        ...(before ? { id: { lt: before } } : {}),
      },
      orderBy: { id: 'desc' },
      take: take + 1,
    });

    const hasMore = rows.length > take;
    const slice = hasMore ? rows.slice(0, take) : rows;
    const messages = slice.reverse().map((m) => this.toDto(m));

    const userMap = await this.loadCounterparts([counterpartId], role !== undefined);
    return {
      conversationId,
      selfRole: null as ChatRole | null,
      isLegacy: role == null,
      messages,
      hasMore,
      counterpart: this.toCounterpart(counterpartId, userMap, role),
    };
  }

  async sendMessage(
    userId: number,
    targetId: number,
    type: MessageType,
    content: string,
  ): Promise<ChatMessageDto> {
    requireLegacyChat(this.config);
    if (userId === targetId) {
      throw new BadRequestException('Cannot message yourself');
    }
    const recipient = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!recipient) {
      throw new BadRequestException('Recipient not found');
    }
    const conversationId = buildConversationId(userId, targetId);
    return this.persistMessage(userId, targetId, conversationId, type, content);
  }

  async sendRoleMessage(actor: ChatActor, targetId: number, targetRole: ChatRole, type: MessageType, content: string, submissionId?: string) {
    const identity = actorIdentity(actor);
    const target = { id: targetId, role: targetRole };
    const conversationId = buildRoleConversationId(identity, target);
    await Promise.all([this.requireIdentity(identity), this.requireIdentity(target)]);
    if (identity.role === 'agent' && type !== 'text') throw new ForbiddenException('经纪会话支持发送文字');
    if (targetRole === 'agent') {
      if (type !== 'text') {
        if (identity.role !== 'player' || !submissionId) throw new BadRequestException('请从经纪职位发送球员档案');
        return this.applyToAgentJob(identity.id, targetId, conversationId, type, content, submissionId);
      }
      const [approved, existing] = await Promise.all([
        this.prisma.agentProfile.findUnique({ where: { userId: targetId, auditStatus: 1 }, select: { id: true } }),
        this.prisma.message.findFirst({ where: { conversationId }, select: { id: true } }),
      ]);
      if (!approved && !existing) throw new ForbiddenException('经纪暂不可联系');
    }
    return this.persistMessage(actor.id, targetId, conversationId, type, content, identity.role, targetRole);
  }

  private async applyToAgentJob(
    userId: number, targetId: number, conversationId: string,
    type: Exclude<MessageType, 'text'>, content: string, submissionId: string,
  ) {
    let attachment: { jobId?: number; playerId?: number; templateId?: number } | null;
    try { attachment = JSON.parse(content); } catch { throw new BadRequestException('档案附件无效'); }
    const jobId = attachment?.jobId;
    if (jobId == null || !Number.isInteger(jobId) || jobId < 1 || jobId > 0xffffffff) {
      throw new BadRequestException('请从经纪职位发送球员档案');
    }
    const templateId = attachment?.templateId;
    if (type === 'status_image' && (!templateId || !Number.isInteger(templateId) || templateId < 1 || templateId > 0xffffffff)) {
      throw new BadRequestException('请选择状态图模板');
    }
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM user WHERE id = ${targetId} FOR UPDATE`;
      const existing = await tx.message.findUnique({ where: { senderId_submissionId: { senderId: userId, submissionId } } });
      const player = await tx.playerProfile.findUnique({ where: { userId }, select: { id: true } });
      if (!player) throw new BadRequestException('请先完善球员档案');
      const validated = JSON.stringify({ playerId: player.id, jobId, ...(type === 'status_image' && { templateId }) });
      if (existing) {
        if (existing.conversationId !== conversationId || existing.type !== type || existing.content !== validated) {
          throw new BadRequestException('发送请求已用于其他投递');
        }
        return { row: existing, created: false };
      }
      await tx.$queryRaw`SELECT id FROM agent_profile WHERE user_id = ${targetId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM job WHERE id = ${jobId} FOR UPDATE`;
      const job = await tx.job.findUnique({
        where: { id: jobId, ...acceptingAgentJob(), agent: { userId: targetId, auditStatus: 1, user: { isActive: true } } },
        select: { agentId: true },
      });
      if (!job?.agentId) throw new NotFoundException('职位当前不可投递');
      if (type === 'status_image' && !await tx.cardTemplate.findUnique({ where: { id: templateId }, select: { id: true } })) {
        throw new BadRequestException('状态图模板不存在');
      }
      const gate = await this.state.allowMessage(conversationId, userId, targetId, { isResume: true }, tx);
      if (!gate.allow) throw new ForbiddenException(gate.reason ?? '等待对方回复后才能继续聊天');
      const data = { conversationId, senderId: userId, recipientId: targetId, senderRole: 'player', recipientRole: 'agent',
        type, content: validated, submissionId };
      const row = this.reminders ? await this.reminders.saveMessage(data, tx) : await tx.message.create({ data });
      await tx.application.create({
        data: { jobId, playerId: player.id, agentId: job.agentId, conversationId,
          resumeType: type === 'resume_link' ? 'profile_link' : 'status_image' },
      });
      return { row, created: true };
    }, { isolationLevel: 'ReadCommitted' });
    if (!result.created) return this.toDto(result.row);
    return this.publishMessage(result.row, 'player', 'agent');
  }

  private async persistMessage(userId: number, targetId: number, conversationId: string, type: MessageType, content: string, senderRole?: ChatRole, recipientRole?: ChatRole): Promise<ChatMessageDto> {
    const isResume = type !== 'text';

    // Screen free-text messages before persisting/sending (resume cards carry no
    // user-authored text).
    if (type === 'text') {
      await this.contentSecurity.assertTextSafe(content, userId);
    }

    const { allow, reason } = await this.state.allowMessage(
      conversationId,
      userId,
      targetId,
      { isResume },
    );
    if (!allow) {
      throw new ForbiddenException(reason ?? '等待对方回复后才能继续聊天');
    }

    const data = {
      conversationId,
      senderId: userId,
      recipientId: targetId,
      senderRole: senderRole ?? null,
      recipientRole: recipientRole ?? null,
      type,
      content,
    };
    const row = this.reminders
      ? await this.reminders.saveMessage(data)
      : await this.prisma.message.create({ data });

    return this.publishMessage(row, senderRole, recipientRole);
  }

  private publishMessage(row: MessageRow, senderRole?: ChatRole, recipientRole?: ChatRole) {
    const { senderId: userId, recipientId: targetId } = row;
    const dto = this.toDto(row);
    // Real-time push: to the recipient, and to the sender's *other* devices so
    // a multi-device session stays in sync (the originating client appends the
    // awaited response itself; mergeMessages dedups any echo).
    if (senderRole && recipientRole) {
      this.gateway.pushToIdentity(targetId, recipientRole, 'message', dto);
      this.gateway.pushToIdentity(userId, senderRole, 'message', dto);
    } else {
      this.gateway.pushToUser(targetId, 'message', dto);
      this.gateway.pushToUser(userId, 'message', dto);
    }
    return dto;
  }

  async markRead(userId: number, conversationId: string) {
    requireLegacyChat(this.config);
    const [a, b] = parseConversationId(conversationId);
    if (userId !== a && userId !== b) {
      throw new ForbiddenException('Not a participant of this conversation');
    }
    return this.readReceipt(userId, conversationId, userId === a ? b : a);
  }

  async markRoleRead(actor: ChatActor, conversationId: string) {
    const identity = actorIdentity(actor);
    await this.requireIdentity(identity);
    const target = roleCounterpart(identity, conversationId);
    return this.readReceipt(actor.id, conversationId, target.id, identity.role, target.role);
  }

  private async readReceipt(userId: number, conversationId: string, targetId: number, role?: ChatRole, targetRole?: ChatRole) {
    const recipientRole = role ?? null;

    const lastUnread = await this.prisma.message.findFirst({
      where: { conversationId, recipientId: userId, recipientRole, readAt: null },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    if (!lastUnread) return { ok: true };

    const readAt = new Date();
    const { count } = await this.prisma.message.updateMany({
      where: {
        conversationId,
        recipientId: userId,
        recipientRole,
        readAt: null,
        id: { lte: lastUnread.id },
      },
      data: { readAt },
    });
    if (count > 0) {
      const receipt: ChatReadReceiptDto = {
        conversationId,
        readerId: userId,
        lastReadMessageId: lastUnread.id,
        readAt: readAt.getTime(),
        ...(role ? { readerRole: role } : {}),
      };
      if (targetRole) this.gateway.pushToIdentity(targetId, targetRole, 'read', receipt);
      else this.gateway.pushToUser(targetId, 'read', receipt);
    }
    return { ok: true };
  }

  private async requireIdentity(identity: ChatIdentity) {
    const user = await this.prisma.user.findUnique({
      where: { id: identity.id },
      select: { isActive: true, roleEntries: { select: { role: true } }, playerProfile: { select: { id: true } }, teamProfile: { select: { id: true } }, agentProfile: { select: { id: true } } },
    });
    if (!user?.isActive || !hasChatRole(user, identity.role)) {
      throw new ForbiddenException('该账号的聊天身份不可用');
    }
  }

  private async loadCounterparts(ids: number[], raw = false) {
    if (ids.length === 0) return new Map<number, Counterpart>();
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
        userType: true,
        playerProfile: { select: { id: true, realName: true, isVerified: true } },
        teamProfile: { select: { id: true, teamName: true, logoUrl: true, isVerified: true } },
        agentProfile: { select: { id: true, name: true, auditStatus: true } },
      },
    });
    return new Map<number, Counterpart | CounterpartRow>(
      users.map((u) => [u.id, raw ? u : this.buildCounterpart(u)]),
    );
  }

  /**
   * Resolve a chat counterpart's display identity. A user may hold both a
   * player and a team profile; we surface the one matching their last-active
   * role (userType), falling back to whichever profile exists, then the WeChat
   * nickname, then a friendly placeholder. The player/team profile ids are
   * always returned so the client can open the matching detail page.
   */
  private buildCounterpart(u: CounterpartRow, role?: ChatRole | null): Counterpart {
    if (role === null) {
      return { id: u.id, role: null, nickname: u.nickname || `用户${u.id}`, avatarUrl: u.avatarUrl || '', isVerified: false, userType: 0, playerId: null, teamId: null };
    }
    if (role === 'agent') {
      const approved = u.agentProfile?.auditStatus === 1;
      return {
        id: u.id, role, nickname: (approved && u.agentProfile?.name) || u.nickname || `用户${u.id}`,
        avatarUrl: u.avatarUrl || '', isVerified: false, userType: roleToUserType(role),
        playerId: null, teamId: null, agentId: approved ? u.agentProfile?.id : null,
      };
    }
    const player = u.playerProfile;
    const team = u.teamProfile;
    const showTeam = role ? role === 'team' : (u.userType === 2 && !!team) || (!player && !!team);
    const nickname =
      (showTeam ? team?.teamName : player?.realName) ||
      u.nickname ||
      `用户${u.id}`;
    const avatarUrl =
      (showTeam ? team?.logoUrl || u.avatarUrl : u.avatarUrl) || '';
    return {
      id: u.id,
      ...(role ? { role } : {}),
      nickname,
      avatarUrl,
      isVerified: (showTeam ? team?.isVerified : player?.isVerified) === true,
      userType: role ? roleToUserType(role) : u.userType,
      playerId: role === 'team' ? null : player?.id ?? null,
      teamId: role === 'player' ? null : team?.id ?? null,
    };
  }

  private toCounterpart(
    id: number,
    userMap: Map<number, Counterpart | CounterpartRow>,
    role?: ChatRole | null,
  ): Counterpart {
    const user = userMap.get(id);
    if (user) return role === undefined ? user as Counterpart : this.buildCounterpart(user as CounterpartRow, role);
    return (
      {
        id,
        ...(role !== undefined ? { role } : {}),
        nickname: `用户${id}`,
        avatarUrl: '',
        isVerified: false,
        userType: role ? roleToUserType(role) : 0,
        playerId: null,
        teamId: null,
      }
    );
  }

  private toDto(m: MessageRow): ChatMessageDto {
    return {
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      recipientId: m.recipientId,
      senderRole: (m.senderRole as ChatRole) ?? null,
      recipientRole: (m.recipientRole as ChatRole) ?? null,
      type: m.type as MessageType,
      content: m.content,
      readAt: m.readAt?.getTime() ?? null,
      createdAt: m.createdAt.getTime(),
    };
  }
}
