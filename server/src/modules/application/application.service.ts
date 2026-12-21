import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { DecideApplicationDto } from './dto/decide-application.dto';
import { TeamMemberService } from '../team-member/team-member.service';
import { buildRoleConversationId } from '../chat/chat-identity';
import { requireLegacyChat } from '../chat/chat-policy';
import type { Role } from '../../common/roles';

@Injectable()
export class ApplicationService {
  constructor(
    private prisma: PrismaService,
    private teamMemberService: TeamMemberService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async create(userId: number, dto: CreateApplicationDto, activeRole?: Role | null) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) throw new BadRequestException('Player profile required');

    const team = await this.prisma.teamProfile.findUnique({ where: { id: dto.teamId } });
    if (!team) throw new NotFoundException('Team not found');

    if (dto.conversationId?.startsWith('C2Cv2_')) {
      if (activeRole !== 'player' || dto.conversationId !== buildRoleConversationId({ id: userId, role: 'player' }, { id: team.userId, role: 'team' })) {
        throw new ForbiddenException('投递会话必须对应当前球员与目标球队');
      }
      const message = await this.prisma.message.findFirst({ where: { conversationId: dto.conversationId, senderId: userId, senderRole: 'player', recipientId: team.userId, recipientRole: 'team', type: { in: ['resume_link', 'status_image'] } } });
      if (!message) throw new BadRequestException('请先发送简历或状态图');
    } else if (dto.conversationId) {
      requireLegacyChat(this.config);
    }

    if (dto.jobId) {
      const job = await this.prisma.job.findUnique({ where: { id: dto.jobId } });
      if (!job || job.deletedAt) throw new NotFoundException('Job not found');
      const today = new Date(new Date(Date.now()+8*3600000).toISOString().slice(0,10))
      if (job.status==='closed' || job.deadline && job.deadline < today) throw new BadRequestException('招募已截止')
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
          agent: { select: { id: true, name: true, auditStatus: true } },
          team: { select: { id: true, teamName: true, teamShortName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.application.count({ where: { playerId: player.id } }),
    ]);

    // Opening "我的投递" clears the unread outcome badge.
    await this.prisma.application.updateMany({
      where: { playerId: player.id, viewedByPlayer: false, status: { not: 'pending' } },
      data: { viewedByPlayer: true },
    });

    return { items: items.map(({ agent, ...item }) => ({
      ...item, ...(agent && { agent: { id: agent.id, name: agent.auditStatus === 1 ? agent.name : '经纪' } }),
    })), total };
  }

  async unreadCount(userId: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) return { count: 0 };
    const count = await this.prisma.application.count({
      where: { playerId: player.id, viewedByPlayer: false, status: { not: 'pending' } },
    });
    return { count };
  }

  async decide(userId: number, id: number, dto: DecideApplicationDto, role?: Role | null) {
    const application = await this.prisma.application.findUnique({
      where: { id },
      include: { team: { select: { userId: true } }, agent: { select: { userId: true } } },
    });
    if (!application) throw new NotFoundException('Application not found');

    const canManage = await this.canManage(userId, role, application);
    if (!canManage) throw new ForbiddenException('Not authorized');

    if (application.status !== 'pending') {
      throw new BadRequestException('Application already decided');
    }

    return this.prisma.application.update({
      where: { id },
      data: {
        status: dto.action === 'accept' ? 'accepted' : 'rejected',
        decidedAt: new Date(),
        decisionReason: dto.reason ?? null,
        viewedByPlayer: false,
      },
    });
  }

  async listByJob(userId: number, jobId: number, role?: Role | null) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { team: { select: { userId: true } }, agent: { select: { userId: true } } },
    });
    if (!job) throw new NotFoundException('Job not found');
    const canManage = await this.canManage(userId, role, job);
    if (!canManage) {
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

    await this.prisma.application.updateMany({
      where: { jobId, viewedByTeam: false },
      data: { viewedByTeam: true },
    });

    return { items, total };
  }

  private async canManage(userId: number, role: Role | null | undefined, publisher: {
    agentId: number | null; teamId: number | null;
    agent: { userId: number } | null; team: { userId: number } | null;
  }) {
    return publisher.agentId != null
      ? role === 'agent' && publisher.agent?.userId === userId
      : role !== 'agent' && publisher.teamId != null
        && (publisher.team?.userId === userId || await this.teamMemberService.userCanManageTeam(userId, publisher.teamId));
  }

  async withdraw(userId: number, id: number) {
    const application = await this.prisma.application.findUnique({
      where: { id },
      include: { player: { select: { userId: true } } },
    });
    if (!application) throw new NotFoundException('Application not found');
    if (application.player.userId !== userId) {
      throw new ForbiddenException('Not authorized');
    }
    if (application.status !== 'pending') {
      throw new BadRequestException('Cannot withdraw a decided application');
    }
    await this.prisma.application.delete({ where: { id } });
    return { id };
  }
}
