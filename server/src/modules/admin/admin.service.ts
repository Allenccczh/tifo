import { playerHighlightsData } from '../../common/utils/player-highlights';
import { playerResidenceData } from '../../common/utils/player-residence';
import { refreshProfileScore, lockProfileForScore } from '../../common/utils/profile-score';
import { Prisma, type Match } from '@prisma/client';
import { PENDING_PROFILE_WHERE, profileReviewWhere } from '../../common/utils/profile-visibility';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FileService } from '../file/file.service';
import { AdminFilterDto } from './dto/admin-filter.dto';
import { AuditActionDto, AuditAgentDto } from './dto/audit-action.dto';
import { UserFilterDto } from './dto/user-filter.dto';
import { EditUserDto } from './dto/edit-user.dto';
import {
  EditCustomCompetitionDto,
  MergeCustomCompetitionDto,
  PromoteCustomCompetitionDto,
} from './dto/custom-competition.dto';
import { PaginatedResult } from '../../common/types/paginated-result.type';
import { decrypt } from '../../common/utils/encryption';
import { getEncryptionKey } from '../../config/secrets.config';
import { ConfigService } from '@nestjs/config';
import { matchReminderSettings, matchTeamNames, publishMatchReminder } from '../match/match-reminder-publication';
import { finishProfileReview, settleJobReview } from '../profile-review/profile-review-round';
import { acceptingAgentJob, recordJobPublication } from '../job/job-publication';

const EDITABLE_MATCH_FIELDS = new Set<string>([
  'competition', 'competitionType', 'matchDate', 'matchTime', 'venue', 'city', 'status', 'round', 'highlight',
  'homeTeamId', 'homeTeam', 'homeTeamShort', 'homeTeamLogo', 'homeScore',
  'awayTeamId', 'awayTeam', 'awayTeamShort', 'awayTeamLogo', 'awayScore',
]);

function matchWriteData(input: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(input).filter(([key]) => EDITABLE_MATCH_FIELDS.has(key))) as Prisma.MatchUncheckedCreateInput;
}

const EDITABLE_PLAYER_FIELDS = new Set([
  'realName',
  'nationality',
  'height',
  'weight',
  'preferredFoot',
  'residenceLocation',
  'residenceProvince',
  'residenceCity',
  'latestTeam',
  'proHighlights',
  'amateurHighlights',
  'campusHighlights',
]);

/** Minimal shape needed to audit a player/team profile (compatible with Prisma delegates & test mocks). */
type ProfileAuditDelegate = {
  findUnique(args: {
    where: { id: number };
  }): Promise<{ id: number; auditStatus: number; takedownReviewPending: boolean; updatedAt: Date } | null>;
  updateMany(args: {
    where: { id: number; auditStatus: number; takedownReviewPending: boolean; updatedAt: Date };
    data: { auditStatus: number; takedownReviewPending: boolean; rejectReason: string | null };
  }): Promise<{ count: number }>;
};

/**
 * auditStatus transitions for profile moderation actions.
 * Status values: 0=待审核, 1=已通过, 2=已驳回, 3=已下架.
 * Only approval restores visibility; rejecting a takedown resubmission keeps it hidden.
 */
const AUDIT_TRANSITIONS: Record<
  string,
  { status: number; requireReason: boolean }
> = {
  approve: { status: 1, requireReason: false },
  reject: { status: 2, requireReason: true },
  takedown: { status: 3, requireReason: true },
};

const profileAuditFilter = (auditStatus?: number) => auditStatus === 0
  ? PENDING_PROFILE_WHERE
  : auditStatus === undefined ? {} : { auditStatus };

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private fileService: FileService,
    private configService: ConfigService,
  ) {}

  private decryptIdNumber(ciphertext: string | null | undefined): string | null {
    if (!ciphertext) return null;
    try {
      return decrypt(ciphertext, getEncryptionKey(this.configService));
    } catch {
      return ciphertext;
    }
  }

  private playerForClient(profile: any, includeIdNumber: boolean) {
    if (!profile) return null;
    const {
      identityVerificationRequestId: _identityVerificationRequestId,
      identityVerificationInProgressAt: _identityVerificationInProgressAt,
      identityVerifyAttemptDate: _identityVerifyAttemptDate,
      identityVerifyAttemptCount: _identityVerifyAttemptCount,
      idNumber,
      ...safe
    } = profile;
    return includeIdNumber
      ? { ...safe, idNumber: this.decryptIdNumber(idNumber) }
      : safe;
  }

  private playerForAudit(profile: any) {
    if (!profile) return null;
    const {
      idNumber: _idNumber,
      identityVerifiedAt: _identityVerifiedAt,
      identityVerificationRequestId: _identityVerificationRequestId,
      identityVerificationInProgressAt: _identityVerificationInProgressAt,
      identityVerifyAttemptDate: _identityVerifyAttemptDate,
      identityVerifyAttemptCount: _identityVerifyAttemptCount,
      ...safe
    } = profile;
    return safe;
  }

  async getPlayers(dto: AdminFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const where = profileAuditFilter(dto.auditStatus);

    const [items, total] = await Promise.all([
      this.prisma.playerProfile.findMany({
        where,
        include: {
          user: { select: { phone: true, nickname: true } },
          positions: { include: { position: true } },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.playerProfile.count({ where }),
    ]);

    return {
      items: items.map((item) => this.playerForClient(item, false)),
      total,
      page,
      pageSize,
    };
  }

  async getTeams(dto: AdminFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const where = profileAuditFilter(dto.auditStatus);

    const [items, total] = await Promise.all([
      this.prisma.teamProfile.findMany({
        where,
        include: {
          user: { select: { phone: true, nickname: true } },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.teamProfile.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async getAgents(dto: AdminFilterDto) {
    const { page = 1, pageSize = 20 } = dto;
    const where = profileAuditFilter(dto.auditStatus);
    const [items, total] = await Promise.all([
      this.prisma.agentProfile.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.agentProfile.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getAgentDetail(id: number) {
    const agent = await this.prisma.agentProfile.findUnique({
      where: { id }, include: { user: { select: { phone: true, nickname: true } } },
    });
    if (!agent) throw new NotFoundException('经纪资料不存在');
    return agent;
  }

  async getPlayerDetail(id: number) {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            openid: true,
            unionid: true,
            phone: true,
            nickname: true,
            avatarUrl: true,
            userType: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        positions: { include: { position: true } },
        tacticalRoles: { include: { tacticalRole: true } },
        careers: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!profile) throw new NotFoundException('Player not found');

    return this.playerForClient(profile, true);
  }

  async getTeamDetail(id: number) {
    const profile = await this.prisma.teamProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            openid: true,
            unionid: true,
            phone: true,
            nickname: true,
            avatarUrl: true,
            userType: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });
    if (!profile) throw new NotFoundException('Team not found');
    return profile;
  }

  async editPlayer(operatorId: number, id: number, data: any) {
    const unsupported = Object.keys(data).filter((field) => !EDITABLE_PLAYER_FIELDS.has(field));
    if (unsupported.length > 0) {
      throw new BadRequestException(`不支持编辑字段：${unsupported.join('、')}`);
    }

    return this.prisma.$transaction(async (tx) => {
      await lockProfileForScore(tx, 'player', id);
      const before = await tx.playerProfile.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Player not found');

      const editData = { ...data, ...playerHighlightsData(data) };
      if (before.identityVerifiedAt && editData.realName !== undefined) {
        if (editData.realName.trim() !== before.realName) {
          throw new ConflictException('实名认证成功后，姓名和身份证号不可修改');
        }
        delete editData.realName;
      }

      Object.assign(editData, playerResidenceData(data, before));
      let updated;
      if (!before.identityVerifiedAt && editData.realName !== undefined) {
        const result = await tx.playerProfile.updateMany({
          where: { id, identityVerifiedAt: null },
          data: editData,
        });
        if (result.count === 0) {
          throw new ConflictException('实名认证状态已更新，请刷新后重试');
        }
        updated = await tx.playerProfile.findUnique({ where: { id } });
      } else {
        updated = await tx.playerProfile.update({ where: { id }, data: editData });
      }

      updated!.profileScore = await refreshProfileScore(tx, 'player', id);
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'player',
          targetId: id,
          action: 'edit',
          beforeData: this.playerForAudit(before) as any,
          afterData: this.playerForAudit(updated) as any,
        },
      });

      return this.playerForClient(updated, true);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async editTeam(operatorId: number, id: number, data: any) {
    if (Object.prototype.hasOwnProperty.call(data, 'profileScore')) throw new BadRequestException('档案评分由系统计算');
    if (['auditStatus', 'takedownReviewPending'].some((field) => Object.prototype.hasOwnProperty.call(data, field))) {
      throw new BadRequestException('审核状态请通过审核操作修改');
    }
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.teamProfile.findUnique({
        where: { id },
      });
      if (!before) throw new NotFoundException('Team not found');

      const updated = await tx.teamProfile.update({
        where: { id },
        data,
      });

      updated.profileScore = await refreshProfileScore(tx, 'team', id);
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'team',
          targetId: id,
          action: 'edit',
          beforeData: before as any,
          afterData: updated as any,
        },
      });

      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  /**
   * Apply a moderation action to a player/team profile and write an AuditLog entry.
   * Legacy report_reject requests use the same rejection transition and audit log.
   */
  private async applyProfileAudit(
    targetType: 'player' | 'team' | 'agent',
    operatorId: number,
    id: number,
    dto: AuditActionDto,
    expectedUpdatedAt?: string,
  ) {
    const action = dto.action === 'report_reject' ? 'reject' : dto.action;
    const transition = AUDIT_TRANSITIONS[action];
    if (!transition) throw new BadRequestException('不支持的操作');
    const reason = dto.reason?.trim();
    if (transition.requireReason && !reason) {
      throw new BadRequestException(action === 'reject' ? '请填写驳回原因' : '请填写下架原因');
    }

    return this.prisma.$transaction(async (tx) => {
      const delegate = ({ player: tx.playerProfile, team: tx.teamProfile, agent: tx.agentProfile }[targetType]) as unknown as ProfileAuditDelegate;
      const profile = await delegate.findUnique({ where: { id } });
      if (!profile) {
        throw new NotFoundException('资料不存在');
      }
      if (expectedUpdatedAt && profile.updatedAt.getTime() !== Date.parse(expectedUpdatedAt)) {
        throw new ConflictException('资料状态已更新，请刷新后重试');
      }
      if (profile.auditStatus === 3 && action !== 'approve' && !(action === 'reject' && profile.takedownReviewPending)) {
        throw new BadRequestException('已下架资料只能重新上架或审核重提资料');
      }

      const auditStatus = profile.auditStatus === 3 && action === 'reject' ? 3 : transition.status;
      const result = await delegate.updateMany({
        where: { id, ...profileReviewWhere(profile) },
        data: {
          auditStatus,
          takedownReviewPending: false,
          rejectReason: action === 'approve' ? null : reason!,
        },
      });
      if (!result.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      const updated = await delegate.findUnique({ where: { id } });

      if (targetType === 'agent' && action === 'approve') {
        const jobs = await tx.job.findMany({ where: { agentId: id, ...acceptingAgentJob(), publication: null } });
        for (const job of jobs) await recordJobPublication(tx, job);
      }

      const pending = profile.auditStatus === 0 || (profile.auditStatus === 3 && profile.takedownReviewPending);
      if (pending) {
        await finishProfileReview(tx, targetType, id, action === 'takedown' ? 'cancel' : action,
          action === 'reject' ? reason : undefined);
      }

      await tx.auditLog.create({
        data: {
          operatorId,
          targetType,
          targetId: id,
          action,
          reason,
          beforeData: { auditStatus: profile.auditStatus, takedownReviewPending: profile.takedownReviewPending } as any,
          afterData: { auditStatus, takedownReviewPending: false } as any,
        },
      });

      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async auditPlayer(operatorId: number, id: number, dto: AuditActionDto) {
    const updated = await this.applyProfileAudit(
      'player',
      operatorId,
      id,
      dto,
    );
    return this.playerForClient(updated, false);
  }

  async auditTeam(operatorId: number, id: number, dto: AuditActionDto) {
    return this.applyProfileAudit(
      'team',
      operatorId,
      id,
      dto,
    );
  }

  async auditAgent(operatorId: number, id: number, dto: AuditAgentDto) {
    return this.applyProfileAudit('agent', operatorId, id, dto, dto.updatedAt);
  }

  async restoreFiles(fileRecordId?: number) {
    return this.fileService.restoreFiles(fileRecordId);
  }

  async getDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalUsers, totalPlayers, totalTeams, pendingPlayerAudits, pendingTeamAudits, pendingAgentAudits, todayNewUsers] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.playerProfile.count(),
        this.prisma.teamProfile.count(),
        this.prisma.playerProfile.count({ where: PENDING_PROFILE_WHERE }),
        this.prisma.teamProfile.count({ where: PENDING_PROFILE_WHERE }),
        this.prisma.agentProfile.count({ where: PENDING_PROFILE_WHERE }),
        this.prisma.user.count({ where: { createdAt: { gte: today } } }),
      ]);

    return { totalUsers, totalPlayers, totalTeams, pendingPlayerAudits, pendingTeamAudits, pendingAgentAudits, todayNewUsers };
  }

  async getUsers(dto: UserFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const where: any = {};
    if (dto.phone) where.phone = { contains: dto.phone };
    if (dto.nickname) where.nickname = { contains: dto.nickname };
    if (dto.userType !== undefined) where.userType = dto.userType;
    if (dto.role) where.roleEntries = { some: { role: dto.role } };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true, phone: true, nickname: true, avatarUrl: true,
          userType: true, isActive: true, createdAt: true,
          roleEntries: { select: { role: true } },
          playerProfile: { select: { id: true, isVerified: true, identityVerifiedAt: true } },
          teamProfile: { select: { id: true, isVerified: true } },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u: any) => ({
        ...u,
        roles: u.roleEntries.map((r: any) => r.role),
        roleEntries: undefined,
      })),
      total,
      page,
      pageSize,
    };
  }

  async getUserDetail(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        playerProfile: true,
        teamProfile: true,
        roleEntries: { select: { role: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const playerProfile = user.playerProfile
      ? this.playerForClient(user.playerProfile, true)
      : null;
    return {
      ...user,
      playerProfile,
      roles: (user as any).roleEntries.map((r: any) => r.role),
      roleEntries: undefined,
    };
  }

  /** Grant a role to a user (admin-only operation). */
  async grantRole(operatorId: number, id: number, role: string) {
    if (role !== 'admin') {
      throw new BadRequestException('仅支持授予管理员身份');
    }
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { roleEntries: { select: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');

    const before = user.roleEntries.map((r) => r.role);
    if (before.includes(role)) {
      return { roles: before };
    }

    await this.prisma.userRole.create({
      data: { userId: id, role, grantedBy: operatorId },
    });
    const after = [...before, role];

    await this.prisma.auditLog.create({
      data: {
        operatorId,
        targetType: 'user',
        targetId: id,
        action: 'grant_role',
        beforeData: { roles: before } as any,
        afterData: { roles: after, role } as any,
      },
    });

    return { roles: after };
  }

  /** Revoke a role from a user (admin-only operation). */
  async revokeRole(operatorId: number, id: number, role: string) {
    if (role !== 'admin') {
      throw new BadRequestException('仅支持撤销管理员身份');
    }
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { roleEntries: { select: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');

    const before = user.roleEntries.map((r) => r.role);
    if (!before.includes(role)) {
      return { roles: before };
    }

    // Guard + delete atomically so concurrent revokes can't drop the last admin.
    await this.prisma.$transaction(async (tx) => {
      const adminCount = await tx.userRole.count({ where: { role: 'admin' } });
      if (adminCount <= 1) {
        throw new BadRequestException('不能撤销最后一名管理员');
      }
      await tx.userRole.deleteMany({ where: { userId: id, role } });
    });
    const after = before.filter((r) => r !== role);

    // If the revoked role was the active view, reset active pointer.
    if (user.userType === 9) {
      await this.prisma.user.update({
        where: { id },
        data: { userType: after.length ? this.roleToUserType(after[0]) : 0 },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        operatorId,
        targetType: 'user',
        targetId: id,
        action: 'revoke_role',
        beforeData: { roles: before } as any,
        afterData: { roles: after, role } as any,
      },
    });

    return { roles: after };
  }

  private roleToUserType(role: string): number {
    if (role === 'player') return 1;
    if (role === 'team') return 2;
    if (role === 'agent') return 3;
    if (role === 'admin') return 9;
    return 0;
  }

  async editUser(operatorId: number, id: number, dto: EditUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id },
      data: dto,
    });

    await this.prisma.auditLog.create({
      data: {
        operatorId,
        targetType: 'user',
        targetId: id,
        action: 'edit',
        beforeData: { nickname: user.nickname, userType: user.userType, isActive: user.isActive } as any,
        afterData: dto as any,
      },
    });

    return updated;
  }

  async setRoleVerification(
    operatorId: number,
    userId: number,
    role: string,
    isVerified: boolean,
  ) {
    if (role !== 'team' && role !== 'agent') {
      throw new BadRequestException('球员 V 认证仅可通过实名认证获得');
    }

    return this.prisma.$transaction(async (tx) => {
      if (role === 'agent') await lockProfileForScore(tx, role, userId, 'userId');
      const lookup = {
        where: { userId },
        select: { id: true, isVerified: true, updatedAt: true },
      } as const;
      const profile = await (role === 'agent' ? tx.agentProfile.findUnique(lookup) : tx.teamProfile.findUnique(lookup));
      if (!profile) {
        throw new NotFoundException(role === 'agent' ? '经纪资料不存在' : 'Team not found');
      }

      if (profile.isVerified !== isVerified) {
        const update = {
          where: { id: profile.id },
          // Agent audit snapshots are tied to the submitted profile version.
          data: { isVerified, ...(role === 'agent' && { updatedAt: profile.updatedAt }) },
        };
        await (role === 'agent' ? tx.agentProfile.update(update) : tx.teamProfile.update(update));

        await tx.auditLog.create({
          data: {
            operatorId,
            targetType: role,
            targetId: profile.id,
            action: 'verification_update',
            beforeData: { isVerified: profile.isVerified } as any,
            afterData: { isVerified } as any,
          },
        });
      }

      return { role, profileId: profile.id, isVerified };
    });
  }

  async getFiles(dto: AdminFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const [items, total] = await Promise.all([
      this.prisma.fileRecord.findMany({
        where: { fileUrl: { startsWith: '/uploads/' } },
        include: { user: { select: { phone: true, nickname: true } } },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.fileRecord.count({ where: { fileUrl: { startsWith: '/uploads/' } } }),
    ]);
    return { items, total, page, pageSize };
  }

  async getAuditLogs(dto: AdminFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        include: { operator: { select: { phone: true, nickname: true } } },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count(),
    ]);
    return { items, total, page, pageSize };
  }

  // Auto-resolve {home,away}TeamId from team names if admin didn't set them.
  // V3 §3.2 TeamMatchStatus needs this linkage — see 2026-04-23 bug #9.
  private async resolveMatchTeamIds(data: Prisma.MatchUncheckedCreateInput, current?: Match) {
    const out = { ...data };
    for (const side of ['home', 'away'] as const) {
      const nameKey = `${side}Team` as const;
      const idKey = `${side}TeamId` as const;
      const name = out[nameKey];
      const shortName = out[`${side}TeamShort`];
      const id = out[idKey];
      if (id !== undefined) {
        if (id === null) continue;
        const team = await this.prisma.teamProfile.findUnique({
          where: { id }, select: { teamName: true, teamShortName: true },
        });
        if (!team) throw new BadRequestException('所选球队不存在');
        Object.assign(out, matchTeamNames(side, team, shortName));
      } else if (current) {
        if (typeof name === 'string' && name.trim() !== current[nameKey]) out[idKey] = null;
      } else if (name || shortName) {
        const team = await this.prisma.teamProfile.findFirst({
          where: { OR: [
            ...(name ? [{ teamName: name }, { teamName: { contains: name } }] : []),
            ...(shortName ? [{ teamShortName: shortName }] : []),
          ] },
          select: { id: true },
        });
        if (team) out[idKey] = team.id;
      }
    }
    return out;
  }

  async createMatch({ notifyNewSchedule, reminderRequestId, ...input }: Record<string, unknown>) {
    const data = matchWriteData(input);
    if (notifyNewSchedule != null && typeof notifyNewSchedule !== 'boolean') {
      throw new BadRequestException('发送新活动提醒选项无效');
    }
    if (notifyNewSchedule) {
      if (!matchReminderSettings(this.configService).mode) throw new BadRequestException('当前环境未启用新活动提醒');
      if (typeof reminderRequestId !== 'string' || !/^[a-z0-9-]{16,64}$/.test(reminderRequestId)) {
        throw new BadRequestException('缺少有效的发布请求编号');
      }
      const previous = () => this.prisma.teamMatchPublication.findUnique({
        where: { requestId: reminderRequestId }, include: { match: true },
      });
      const existing = await previous();
      if (existing) return existing.match;
      try {
        return await this.prisma.$transaction((tx) => publishMatchReminder(tx, data, reminderRequestId));
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const retry = await previous();
          if (retry) return retry.match;
        }
        throw error;
      }
    }
    const resolved = await this.resolveMatchTeamIds(data);
    return this.prisma.match.create({ data: resolved });
  }

  async editMatch(operatorId: number, id: number, { notifyNewSchedule, ...input }: Record<string, unknown>) {
    if (notifyNewSchedule) throw new BadRequestException('新活动提醒只能在新建赛事时发送');
    const match = await this.prisma.match.findUnique({ where: { id } });
    if (!match) throw new NotFoundException('Match not found');

    const resolved = await this.resolveMatchTeamIds(matchWriteData(input), match);
    const homeId = resolved.homeTeamId === undefined ? match.homeTeamId : resolved.homeTeamId;
    const awayId = resolved.awayTeamId === undefined ? match.awayTeamId : resolved.awayTeamId;
    if (homeId && homeId === awayId && (homeId !== match.homeTeamId || awayId !== match.awayTeamId)) {
      throw new BadRequestException('主客队不能相同');
    }
    const updated = await this.prisma.match.update({ where: { id }, data: resolved });

    await this.prisma.auditLog.create({
      data: {
        operatorId,
        targetType: 'match',
        targetId: id,
        action: 'edit',
        beforeData: match as any,
        afterData: updated as any,
      },
    });

    return updated;
  }

  async deleteMatch(operatorId: number, id: number) {
    const match = await this.prisma.match.findUnique({ where: { id } });
    if (!match) throw new NotFoundException('Match not found');

    await this.prisma.match.delete({ where: { id } });

    await this.prisma.auditLog.create({
      data: {
        operatorId,
        targetType: 'match',
        targetId: id,
        action: 'delete',
        beforeData: match as any,
        afterData: undefined,
      },
    });

    return { success: true };
  }

  async getJobs(dto: AdminFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const where: any = {};
    if (dto.auditStatus !== undefined) where.auditStatus = dto.auditStatus;

    const [items, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        include: {
          team: { select: { id: true, teamName: true } },
          agent: { select: { id: true, name: true } },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.job.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async getApplications(dto: AdminFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = dto;
    const [items, total] = await Promise.all([
      this.prisma.application.findMany({
        include: {
          player: { select: { id: true, realName: true } },
          team: { select: { id: true, teamName: true } },
          agent: { select: { id: true, name: true } },
          job: { select: { id: true, title: true } },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.application.count(),
    ]);

    return { items, total, page, pageSize };
  }

  async getJobDetail(id: number) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: { team: true, match: true, agent: { select: { id: true, name: true } } },
    });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async createJob(data: any) {
    if (data.agentId != null || data.agent != null) throw new BadRequestException('经纪职位由经纪发布');
    if (data.teamId == null && data.team == null) throw new BadRequestException('请选择发布球队');
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.job.create({ data });
      await recordJobPublication(tx, created);
      return created;
    });
  }

  private async lockJobForModeration(tx: Prisma.TransactionClient, id: number, agentId: number | null) {
    if (agentId != null) await tx.$queryRaw`SELECT id FROM agent_profile WHERE id = ${agentId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM job WHERE id = ${id} FOR UPDATE`;
    const job = await tx.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async editJob(operatorId: number, id: number, data: any) {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Job not found');

    return this.prisma.$transaction(async (tx) => {
      const before = await this.lockJobForModeration(tx, id, job.agentId);
      const { agentId: _agentId, agent: _agent, ...changes } = data;
      if (before.agentId != null) {
        delete changes.teamId;
        delete changes.team;
      }
      if (before.agentId == null && changes.teamId === null) throw new BadRequestException('请选择发布球队');
      const updated = await tx.job.update({ where: { id }, data: changes });
      if (updated.teamId !== before.teamId || updated.publishedById !== before.publishedById) {
        await finishProfileReview(tx, 'job', id, 'cancel');
      }
      await settleJobReview(tx, updated);
      await recordJobPublication(tx, updated);
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'job',
          targetId: id,
          action: 'edit',
          beforeData: before as any,
          afterData: updated as any,
        },
      });
      return updated;
    });
  }

  async deleteJob(operatorId: number, id: number) {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Job not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.job.delete({ where: { id } });
      await finishProfileReview(tx, 'job', id, 'cancel');
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'job',
          targetId: id,
          action: 'delete',
          beforeData: job as any,
          afterData: undefined,
        },
      });
    });

    return { success: true };
  }

  async auditJob(operatorId: number, id: number, dto: AuditActionDto) {
    if (dto.action === 'reject' && !dto.reason) {
      throw new BadRequestException('Rejection reason is required');
    }

    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Job not found');

    const auditStatus = dto.action === 'approve' ? 1 : 2;

    return this.prisma.$transaction(async (tx) => {
      const before = await this.lockJobForModeration(tx, id, job.agentId);
      const updated = await tx.job.update({
        where: { id },
        data: {
          auditStatus,
          rejectReason: dto.action === 'reject' ? dto.reason : null,
        },
      });
      await settleJobReview(tx, updated);
      await recordJobPublication(tx, updated);

      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'job',
          targetId: id,
          action: dto.action,
          reason: dto.reason,
          beforeData: { auditStatus: before.auditStatus } as any,
          afterData: { auditStatus } as any,
        },
      });
      return updated;
    });
  }

  async getAdBanners() {
    const items = await this.prisma.adBanner.findMany({ orderBy: { sortOrder: 'asc' } });
    return { items, total: items.length };
  }

  async getAdBannerDetail(id: number) {
    const banner = await this.prisma.adBanner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundException('Banner not found');
    return banner;
  }

  async createAdBanner(operatorId: number, data: any) {
    const created = await this.prisma.adBanner.create({
      data: {
        ...data,
        startAt: data.startAt ? new Date(data.startAt) : undefined,
        endAt: data.endAt ? new Date(data.endAt) : undefined,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        operatorId, targetType: 'ad_banner', targetId: created.id,
        action: 'create', beforeData: undefined, afterData: created as any,
      },
    });
    return created;
  }

  async editAdBanner(operatorId: number, id: number, data: any) {
    const before = await this.prisma.adBanner.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Banner not found');
    const updated = await this.prisma.adBanner.update({
      where: { id },
      data: {
        ...data,
        startAt: data.startAt ? new Date(data.startAt) : undefined,
        endAt: data.endAt ? new Date(data.endAt) : undefined,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        operatorId, targetType: 'ad_banner', targetId: id,
        action: 'edit', beforeData: before as any, afterData: updated as any,
      },
    });
    return updated;
  }

  async deleteAdBanner(operatorId: number, id: number) {
    const banner = await this.prisma.adBanner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundException('Banner not found');
    await this.prisma.adBanner.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: {
        operatorId, targetType: 'ad_banner', targetId: id,
        action: 'delete', beforeData: banner as any, afterData: undefined,
      },
    });
    return { ok: true };
  }

  async createDictEntry(type: string, data: any) {
    const model = this.getDictModel(type);
    return model.create({ data });
  }

  async editDictEntry(type: string, id: number, data: any) {
    const model = this.getDictModel(type);
    const entry = await model.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException(`${type} entry not found`);
    return model.update({ where: { id }, data });
  }

  async deleteDictEntry(type: string, id: number) {
    const model = this.getDictModel(type);
    const entry = await model.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException(`${type} entry not found`);
    await model.delete({ where: { id } });
    return { success: true };
  }

  // ============================================================
  // Custom competition merge (#64) — surface team-submitted free-text
  // 自定义参赛赛事 and edit / merge / promote it into the official
  // Competition dictionary so filtering 口径 stays unified.
  // ============================================================

  /** Distinct non-empty customCompetition values with the teams using each. */
  async listCustomCompetitions() {
    const teams = await this.prisma.teamProfile.findMany({
      where: { customCompetition: { not: null } },
      select: { id: true, teamName: true, customCompetition: true },
      orderBy: { id: 'asc' },
    });
    const groups = new Map<
      string,
      {
        value: string;
        teamCount: number;
        teams: { id: number; teamName: string }[];
      }
    >();
    for (const team of teams) {
      const value = team.customCompetition;
      if (!value || !value.trim()) continue;
      const group = groups.get(value) ?? { value, teamCount: 0, teams: [] };
      group.teamCount += 1;
      group.teams.push({ id: team.id, teamName: team.teamName });
      groups.set(value, group);
    }
    return Array.from(groups.values());
  }

  /** Rename (or clear when value is empty) the custom competition text on every matching team. */
  async editCustomCompetition(
    operatorId: number,
    dto: EditCustomCompetitionDto,
  ) {
    const nextValue = dto.value.trim() || null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.prisma.$transaction(async (tx: any) => {
      const teams = await tx.teamProfile.findMany({
        where: { customCompetition: dto.source },
        select: { id: true, customCompetition: true },
      });
      for (const team of teams) {
        await tx.teamProfile.update({
          where: { id: team.id },
          data: { customCompetition: nextValue },
        });
        await refreshProfileScore(tx, 'team', team.id);
        await tx.auditLog.create({
          data: {
            operatorId,
            targetType: 'team',
            targetId: team.id,
            action: 'edit-custom-comp',
            beforeData: { customCompetition: team.customCompetition } as any,
            afterData: { customCompetition: nextValue } as any,
          },
        });
      }
      return { updated: teams.length };
    });
  }

  /** Merge a custom competition value into an existing official Competition entry. */
  async mergeCustomCompetition(
    operatorId: number,
    dto: MergeCustomCompetitionDto,
  ) {
    const competition = await this.prisma.competition.findUnique({
      where: { id: dto.competitionId },
    });
    if (!competition) throw new NotFoundException('Competition not found');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.prisma.$transaction((tx: any) =>
      this.mergeWithinTx(tx, operatorId, dto.source, dto.competitionId),
    );
  }

  /** Create a new official Competition then merge the custom value into it (atomically). */
  async promoteCustomCompetition(
    operatorId: number,
    dto: PromoteCustomCompetitionDto,
  ) {
    const name = (dto.name ?? dto.source).trim();
    if (!name) throw new BadRequestException('Competition name is required');
    const duplicate = await this.prisma.competition.findFirst({
      where: { name, type: dto.type },
    });
    if (duplicate) {
      throw new BadRequestException(
        `Competition "${name}" already exists; merge into it instead`,
      );
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.prisma.$transaction(async (tx: any) => {
      const competition = await tx.competition.create({
        data: {
          name,
          type: dto.type,
          level: dto.level,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'competition',
          targetId: competition.id,
          action: 'create',
          afterData: competition as any,
        },
      });
      const result = await this.mergeWithinTx(
        tx,
        operatorId,
        dto.source,
        competition.id,
      );
      return { competition, ...result };
    });
  }

  /**
   * Point every team using `source` at `competitionId` (dedup) and clear their custom
   * text. Numeric-looking IDs are normalized to numbers so the team stays matchable by
   * the number-based competition filter; non-numeric legacy entries are preserved.
   * Runs on the provided transaction client so callers can compose it atomically.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async mergeWithinTx(
    tx: any,
    operatorId: number,
    source: string,
    competitionId: number,
  ) {
    const teams = await tx.teamProfile.findMany({
      where: { customCompetition: source },
      select: { id: true, competitions: true, customCompetition: true },
    });
    for (const team of teams) {
      const current: unknown[] = Array.isArray(team.competitions)
        ? team.competitions
        : [];
      const normalized = current.map((item) =>
        typeof item === 'string' && /^\d+$/.test(item.trim())
          ? Number(item)
          : item,
      );
      const hasTarget = normalized.some((item) => item === competitionId);
      const nextCompetitions = hasTarget
        ? normalized
        : [...normalized, competitionId];
      await tx.teamProfile.update({
        where: { id: team.id },
        data: { competitions: nextCompetitions, customCompetition: null },
      });
      await refreshProfileScore(tx, 'team', team.id);
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'team',
          targetId: team.id,
          action: 'merge-competition',
          beforeData: {
            competitions: current,
            customCompetition: team.customCompetition,
          } as any,
          afterData: {
            competitions: nextCompetitions,
            customCompetition: null,
          } as any,
        },
      });
    }
    return { merged: teams.length, competitionId };
  }

  private getDictModel(type: string) {
    const map: Record<string, any> = {
      positions: this.prisma.position,
      'tactical-roles': this.prisma.tacticalRole,
      competitions: this.prisma.competition,
      'role-categories': this.prisma.roleCategory,
    };
    const model = map[type];
    if (!model) throw new BadRequestException(`Unknown dict type: ${type}`);
    return model;
  }
}
