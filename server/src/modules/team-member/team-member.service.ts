import { PUBLIC_PROFILE_WHERE, PUBLIC_TEAM_WHERE } from '../../common/utils/profile-visibility';
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InviteDto } from './dto/invite.dto';
import { RespondDto } from './dto/respond.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

type TeamMemberRole = 'owner' | 'admin' | 'member';
export const activeTeamManager = { status: 'active', role: { in: ['owner', 'admin'] } };

@Injectable()
export class TeamMemberService {
  constructor(private prisma: PrismaService) {}

  async userCanManageTeam(userId: number, teamId: number) {
    const team = await this.prisma.teamProfile.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');

    if (team.userId === userId) return true;

    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer) return false;
    const mine = await this.prisma.teamMember.findFirst({
      where: { teamId, playerId: callerPlayer.id, ...activeTeamManager },
    });
    return !!mine;
  }

  async userManagesAnyTeam(userId?: number): Promise<boolean> {
    if (!userId) return false;
    const ids = await this.manageableTeamIds(userId);
    return ids.length > 0;
  }

  private async assertCanManageTeam(userId: number, teamId: number) {
    const authorized = await this.userCanManageTeam(userId, teamId);
    if (!authorized) throw new ForbiddenException('Not authorized');
  }

  async resolveManageableTeam(userId: number, teamId?: number) {
    if (teamId) {
      await this.assertCanManageTeam(userId, teamId);
      const team = await this.prisma.teamProfile.findUnique({ where: { id: teamId } });
      if (!team) throw new NotFoundException('Team not found');
      return team;
    }

    const owned = await this.prisma.teamProfile.findUnique({ where: { userId } });
    if (owned) return owned;

    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer) throw new BadRequestException('Team profile required');

    const membership = await this.prisma.teamMember.findFirst({
      where: { playerId: callerPlayer.id, status: 'active', role: { in: ['owner', 'admin'] } },
      include: { team: true },
      orderBy: { joinedAt: 'desc' },
    });
    if (!membership) throw new BadRequestException('Team profile required');
    return membership.team;
  }

  async invite(userId: number, dto: InviteDto) {
    await this.assertCanManageTeam(userId, dto.teamId);

    const player = await this.prisma.playerProfile.findUnique({
      where: { id: dto.playerId },
    });
    if (!player) throw new NotFoundException('Player not found');

    const existing = await this.prisma.teamMember.findUnique({
      where: { teamId_playerId: { teamId: dto.teamId, playerId: dto.playerId } } as any,
    });
    if (existing) {
      // A previously rejected join request can be revived as a fresh invitation.
      if (existing.status === 'rejected') {
        return this.prisma.teamMember.update({
          where: { id: existing.id },
          data: {
            status: 'pending',
            role: dto.role ?? 'member',
            invitedBy: userId,
            invitedAt: new Date(),
            joinedAt: null,
          },
        });
      }
      throw new BadRequestException('Already member or invited');
    }

    return this.prisma.teamMember.create({
      data: {
        teamId: dto.teamId,
        playerId: dto.playerId,
        status: 'pending',
        role: dto.role ?? 'member',
        invitedBy: userId,
      },
    });
  }

  async respond(userId: number, membershipId: number, dto: RespondDto) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Invitation not found');
    if (m.status !== 'pending') throw new BadRequestException('Invitation no longer pending');

    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer || callerPlayer.id !== m.playerId) {
      throw new ForbiddenException('Not authorized');
    }

    if (dto.action === 'accept') {
      return this.prisma.teamMember.update({
        where: { id: membershipId },
        data: { status: 'active', joinedAt: new Date() },
      });
    } else {
      await this.prisma.teamMember.delete({ where: { id: membershipId } });
      return { ok: true };
    }
  }

  async leave(userId: number, membershipId: number) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Membership not found');

    const callerPlayer = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!callerPlayer || callerPlayer.id !== m.playerId) {
      throw new ForbiddenException('Not authorized');
    }

    await this.prisma.teamMember.delete({ where: { id: membershipId } });
    return { ok: true };
  }

  async removeMember(userId: number, membershipId: number) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Membership not found');

    await this.assertCanManageTeam(userId, m.teamId);

    await this.prisma.teamMember.delete({ where: { id: membershipId } });
    return { ok: true };
  }

  async updateRole(userId: number, membershipId: number, dto: UpdateMemberRoleDto) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Membership not found');
    await this.assertCanManageTeam(userId, m.teamId);
    return this.prisma.teamMember.update({ where: { id: membershipId }, data: { role: dto.role } });
  }

  async listMyInvitations(userId: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) return { items: [], total: 0 };

    const items = await this.prisma.teamMember.findMany({
      where: { playerId: player.id, status: 'pending' },
      include: {
        team: { select: { id: true, teamName: true, teamShortName: true } },
      },
      orderBy: { invitedAt: 'desc' },
    });

    return { items, total: items.length };
  }

  async listTeamsForPlayer(playerId: number, userId?: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { id: playerId } });
    if (!player) throw new NotFoundException('Player not found');
    if (player.auditStatus === 3 && player.userId !== userId) throw new ForbiddenException('Profile not accessible');
    const items = await this.prisma.teamMember.findMany({
      where: { playerId, status: 'active', team: PUBLIC_TEAM_WHERE },
      include: {
        team: { select: { id: true, teamName: true, teamShortName: true } },
      },
      orderBy: { joinedAt: 'desc' },
    });
    return { items, total: items.length };
  }

  async listMembersForTeam(teamId: number, userId?: number) {
    const team = await this.prisma.teamProfile.findUnique({
      where: { id: teamId },
      include: {
        user: {
          select: {
            id: true,
            nickname: true,
            phone: true,
            playerProfile: { select: { id: true, userId: true, realName: true, residenceLocation: true, auditStatus: true } },
          },
        },
      },
    });
    if (!team) throw new NotFoundException('Team not found');
    const canManage = userId !== undefined && await this.userCanManageTeam(userId, teamId);
    if (team.auditStatus !== PUBLIC_TEAM_WHERE.auditStatus && !canManage) throw new ForbiddenException('Profile not accessible');

    const items = await this.prisma.teamMember.findMany({
      where: { teamId, status: 'active', ...(!canManage && { player: PUBLIC_PROFILE_WHERE }) },
      include: {
        player: {
          select: {
            id: true, userId: true, realName: true, residenceLocation: true,
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    const ownerPlayer = team.user.playerProfile;
    const owner = {
      id: 0,
      teamId: team.id,
      playerId: ownerPlayer?.id ?? 0,
      status: 'active',
      role: 'owner' as TeamMemberRole,
      invitedBy: null,
      invitedAt: team.createdAt,
      joinedAt: team.createdAt,
      player: ownerPlayer ?? {
        id: 0,
        userId: team.userId,
        realName: team.user.nickname || team.user.phone || '球队负责人',
        residenceLocation: team.locationCity,
      },
    };
    const visibleItems = [...(!canManage && ownerPlayer?.auditStatus === 3 ? [] : [owner]), ...items.filter((item) => item.playerId !== owner.playerId)];
    return { items: visibleItems, total: visibleItems.length };
  }

  async listMyTeamIdentities(userId: number) {
    const ownedTeam = await this.prisma.teamProfile.findUnique({
      where: { userId },
      select: { id: true, teamName: true, teamShortName: true },
    });
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    const memberships = player
      ? await this.prisma.teamMember.findMany({
          where: { playerId: player.id, status: 'active' },
          include: { team: { select: { id: true, teamName: true, teamShortName: true } } },
          orderBy: { joinedAt: 'desc' },
        })
      : [];

    const items = [
      ...(ownedTeam ? [{ membershipId: null, teamId: ownedTeam.id, team: ownedTeam, role: 'owner' as TeamMemberRole, canManage: true }] : []),
      ...memberships
        .filter((item) => item.teamId !== ownedTeam?.id)
        .map((item) => ({
          membershipId: item.id,
          teamId: item.teamId,
          team: item.team,
          role: item.role as TeamMemberRole,
          canManage: item.role === 'owner' || item.role === 'admin',
        })),
    ];
    return { items, total: items.length };
  }

  private async manageableTeamIds(userId: number): Promise<number[]> {
    const ids = new Set<number>();
    const owned = await this.prisma.teamProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (owned) ids.add(owned.id);
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (player) {
      const memberships = await this.prisma.teamMember.findMany({
        where: { playerId: player.id, status: 'active', role: { in: ['owner', 'admin'] } },
        select: { teamId: true },
      });
      memberships.forEach((m) => ids.add(m.teamId));
    }
    return [...ids];
  }

  async requestJoin(userId: number, teamId: number) {
    const team = await this.prisma.teamProfile.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');
    if (team.userId === userId) throw new BadRequestException('Cannot join your own team');

    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) throw new BadRequestException('Player profile required');
    if (player.auditStatus !== 1) throw new BadRequestException('Player profile must be approved first');

    const existing = await this.prisma.teamMember.findUnique({
      where: { teamId_playerId: { teamId, playerId: player.id } } as any,
    });
    if (existing) {
      if (existing.status === 'active') throw new BadRequestException('Already a member');
      if (existing.status === 'requested') throw new BadRequestException('Request already pending');
      if (existing.status === 'pending') throw new BadRequestException('Team already invited you');
      if (existing.status === 'rejected') {
        // Re-apply after a prior rejection (unique [teamId, playerId] forces an update).
        return this.prisma.teamMember.update({
          where: { id: existing.id },
          data: { status: 'requested', role: 'member', invitedBy: null, invitedAt: new Date() },
        });
      }
      throw new BadRequestException('Already member or invited');
    }

    return this.prisma.teamMember.create({
      data: { teamId, playerId: player.id, status: 'requested', role: 'member', invitedBy: null },
    });
  }

  async listJoinRequests(userId: number) {
    const teamIds = await this.manageableTeamIds(userId);
    if (!teamIds.length) return { items: [], total: 0 };
    const items = await this.prisma.teamMember.findMany({
      where: { teamId: { in: teamIds }, status: 'requested' },
      include: {
        player: { select: { id: true, userId: true, realName: true, residenceLocation: true } },
        team: { select: { id: true, teamName: true, teamShortName: true } },
      },
      orderBy: { invitedAt: 'desc' },
    });
    return { items, total: items.length };
  }

  async approveRequest(userId: number, membershipId: number, dto: RespondDto) {
    const m = await this.prisma.teamMember.findUnique({ where: { id: membershipId } });
    if (!m) throw new NotFoundException('Request not found');
    if (m.status !== 'requested') throw new BadRequestException('Request no longer pending');
    await this.assertCanManageTeam(userId, m.teamId);

    if (dto.action === 'accept') {
      return this.prisma.teamMember.update({
        where: { id: membershipId },
        data: { status: 'active', joinedAt: new Date() },
      });
    }
    // Keep a rejected record so the applicant can see the outcome (re-request is
    // allowed later via requestJoin).
    return this.prisma.teamMember.update({
      where: { id: membershipId },
      data: { status: 'rejected', joinedAt: null },
    });
  }

  async listMySentRequests(userId: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!player) return { items: [], total: 0 };

    const items = await this.prisma.teamMember.findMany({
      where: { playerId: player.id, invitedBy: null, status: { in: ['requested', 'rejected', 'active'] } },
      include: {
        team: { select: { id: true, teamName: true, teamShortName: true } },
      },
      orderBy: { invitedAt: 'desc' },
    });
    return { items, total: items.length };
  }

  async notificationCounts(userId: number) {
    const player = await this.prisma.playerProfile.findUnique({ where: { userId } });
    const invitations = player
      ? await this.prisma.teamMember.count({ where: { playerId: player.id, status: 'pending' } })
      : 0;
    const teamIds = await this.manageableTeamIds(userId);
    const joinRequests = teamIds.length
      ? await this.prisma.teamMember.count({ where: { teamId: { in: teamIds }, status: 'requested' } })
      : 0;
    return { invitations, joinRequests };
  }
}
