import { PUBLIC_PROFILE_WHERE, profileForUser, profileReviewWhere, profileReviewData } from '../../common/utils/profile-visibility';
import { finishProfileReview, openProfileReview } from '../profile-review/profile-review-round';
import { playerHighlightsData } from '../../common/utils/player-highlights';
import { playerResidenceData, playerResidenceWhere } from '../../common/utils/player-residence';
import { browseRegionCity, type BrowseRegion } from '../../common/utils/browse-region';
import { refreshProfileScore, lockProfileForScore } from '../../common/utils/profile-score';
import { rankedProfilePage } from '../../common/utils/discovery-ranking';
import { Prisma } from '@prisma/client';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import { CreatePlayerDto } from './dto/create-player.dto';
import { UpdatePlayerDto } from './dto/update-player.dto';
import { PatchPlayerDto } from './dto/patch-player.dto';
import { PlayerFilterDto } from './dto/player-filter.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { PaginatedResult } from '../../common/types/paginated-result.type';
import { encrypt, decrypt } from '../../common/utils/encryption';
import { getEncryptionKey } from '../../config/secrets.config';
import { USER_AVATAR_SELECT } from '../../common/types/user-avatar.select';
import { maskIdNumber, normalizeIdNumber } from './identity-verification.utils';

@Injectable()
export class PlayerService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private contentSecurity: ContentSecurityService,
  ) {}

  private get encryptionKey(): string {
    return getEncryptionKey(this.config);
  }

  private encryptIdNumber(idNumber: string): string {
    if (!idNumber) return idNumber;
    return encrypt(idNumber, this.encryptionKey);
  }

  private decryptIdNumber(ciphertext: string): string {
    if (!ciphertext) return ciphertext;
    try {
      return decrypt(ciphertext, this.encryptionKey);
    } catch {
      // If decryption fails (e.g. plaintext legacy data), return as-is
      return ciphertext;
    }
  }

  private assertIdentityFieldsMutable(
    existing: { realName: string; idNumber: string; identityVerifiedAt: Date | null },
    dto: Pick<PatchPlayerDto, 'realName' | 'idNumber'>,
  ) {
    if (!existing.identityVerifiedAt) return;
    const existingIdNumber = normalizeIdNumber(this.decryptIdNumber(existing.idNumber));
    const changesName = dto.realName !== undefined && dto.realName.trim() !== existing.realName;
    const changesIdNumber = dto.idNumber !== undefined
      && normalizeIdNumber(dto.idNumber) !== existingIdNumber;
    if (changesName || changesIdNumber) {
      throw new ConflictException('实名认证成功后，姓名和身份证号不可修改');
    }
  }

  private sanitizePublicProfile<T extends {
    auditStatus: number;
    idNumber: string;
    identityVerifiedAt: Date | null;
    identityVerificationRequestId: string | null;
    identityVerificationInProgressAt: Date | null;
    identityVerifyAttemptDate: Date | null;
    identityVerifyAttemptCount: number;
  }>(profile: T) {
    const {
      idNumber: _idNumber,
      identityVerifiedAt: _identityVerifiedAt,
      identityVerificationRequestId: _identityVerificationRequestId,
      identityVerificationInProgressAt: _identityVerificationInProgressAt,
      identityVerifyAttemptDate: _identityVerifyAttemptDate,
      identityVerifyAttemptCount: _identityVerifyAttemptCount,
      ...safe
    } = profile;
    return profileForUser(safe);
  }

  private async findProfileWithRelations(userId: number) {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { userId },
      include: {
        positions: { include: { position: true } },
        tacticalRoles: { include: { tacticalRole: true } },
        careers: { orderBy: { sortOrder: 'asc' } },
        user: { select: USER_AVATAR_SELECT },
      },
    });
    if (!profile) return null;
    const {
      identityVerificationRequestId: _identityVerificationRequestId,
      identityVerificationInProgressAt: _identityVerificationInProgressAt,
      identityVerifyAttemptDate: _identityVerifyAttemptDate,
      identityVerifyAttemptCount: _identityVerifyAttemptCount,
      ...clientProfile
    } = profile;
    const idNumber = this.decryptIdNumber(clientProfile.idNumber);
    return profileForUser(profile.identityVerifiedAt
      ? { ...clientProfile, idNumber: undefined, idNumberMasked: maskIdNumber(idNumber) }
      : { ...clientProfile, idNumber });
  }

  /**
   * Build the flat scalar data object from a CreatePlayerDto.
   * Used by both `create` and `updateMyProfile`.
   */
  private buildPlayerData(dto: CreatePlayerDto) {
    return {
      realName: dto.realName,
      nationality: dto.nationality,
      idNumber: this.encryptIdNumber(dto.idNumber),
      gender: dto.gender,
      birthDate: new Date(dto.birthDate),
      height: dto.height,
      weight: dto.weight,
      preferredFoot: dto.preferredFoot,
      hukouProvince: dto.hukouProvince,
      hukouCity: dto.hukouCity,
      hukouDistrict: dto.hukouDistrict,
      hukouStreet: dto.hukouStreet,
      currentLocations: dto.currentLocations ?? undefined,
      educationStatus: dto.educationStatus,
      educationDetail: dto.educationDetail,
      socialInsurance: dto.socialInsurance,
      insuranceLocation: dto.insuranceLocation,
      propertyLocations: dto.propertyLocations ?? undefined,
      matchTypes: dto.matchTypes,
      careerStatus: dto.careerStatus,
      lastContractEnd: dto.lastContractEnd
        ? new Date(dto.lastContractEnd)
        : null,
      contractProofUrl: dto.contractProofUrl,
      playedLastYear: dto.playedLastYear,
      latestTeam: dto.latestTeam,
      residenceLocation: dto.residenceLocation,
      ...playerResidenceData(dto),
      nationalTeamExp: dto.nationalTeamExp ?? undefined,
      proLeagues: dto.proLeagues ?? undefined,
      ...playerHighlightsData(dto),
      availabilityTypes: dto.availabilityTypes ?? undefined,
      socialQrUrl: dto.socialQrUrl,
      posterPhotoUrl: dto.posterPhotoUrl,
      auditStatus: 0,
    };
  }

  /**
   * Sync position, tacticalRole, and career relations inside a transaction.
   * Deletes existing relations first (safe for both create and update).
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async syncRelations(
    tx: any,
    playerId: number,
    dto: Pick<CreatePlayerDto, 'positionIds' | 'tacticalRoleIds' | 'careers'>,
  ) {
    // Replace position relations
    await tx.playerPositionRelation.deleteMany({ where: { playerId } });
    if (dto.positionIds?.length) {
      await tx.playerPositionRelation.createMany({
        data: dto.positionIds.map((positionId) => ({
          playerId,
          positionId,
        })),
      });
    }

    // Replace tactical role relations
    await tx.playerTacticalRoleRelation.deleteMany({ where: { playerId } });
    if (dto.tacticalRoleIds?.length) {
      await tx.playerTacticalRoleRelation.createMany({
        data: dto.tacticalRoleIds.map((tacticalRoleId) => ({
          playerId,
          tacticalRoleId,
        })),
      });
    }

    // Replace career records
    await tx.playerCareer.deleteMany({ where: { playerId } });
    if (dto.careers?.length) {
      await tx.playerCareer.createMany({
        data: dto.careers.map((career, index) => ({
          playerId,
          category: career.category,
          teamName: career.teamName,
          startDate: career.startDate ? new Date(career.startDate) : null,
          endDate: career.endDate ? new Date(career.endDate) : null,
          appearances: career.appearances ?? null,
          honors: career.honors ?? null,
          sortOrder: index,
        })),
      });
    }
  }

  /** Screen all user-authored free-text on a player profile before persisting. */
  private async screenPlayerText(
    dto: CreatePlayerDto | UpdatePlayerDto | PatchPlayerDto,
    userId: number,
  ) {
    await this.contentSecurity.assertTextSafe(
      [
        dto.realName,
        dto.latestTeam,
        dto.residenceLocation,
        dto.educationDetail,
        ...(dto.proHighlights ?? []),
        ...(dto.amateurHighlights ?? []),
        ...(dto.campusHighlights ?? []),
        ...(dto.careers?.flatMap((c) => [c.teamName, c.honors]) ?? []),
      ],
      userId,
    );
  }

  async create(userId: number, dto: CreatePlayerDto) {
    await this.screenPlayerText(dto, userId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await this.prisma.$transaction(async (tx: any) => {
      const player = await tx.playerProfile.create({
        data: {
          userId,
          ...this.buildPlayerData(dto),
        },
      });

      await this.syncRelations(tx, player.id, dto);
      await refreshProfileScore(tx, 'player', player.id);

      // Grant the 'player' role (optimistic — independent of audit status).
      await tx.userRole.upsert({
        where: { userId_role: { userId, role: 'player' } },
        create: { userId, role: 'player' },
        update: {},
      });

      // If the user had no active role yet, point them at the new one.
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (user && user.userType === 0) {
        await tx.user.update({ where: { id: userId }, data: { userType: 1 } });
      }

      // Clean up draft after successful creation
      await tx.playerDraft.deleteMany({ where: { userId } });

    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    return this.findProfileWithRelations(userId);
  }

  // ── Draft CRUD ──────────────────────────────────────

  async getDraft(userId: number) {
    return this.prisma.playerDraft.findUnique({ where: { userId } });
  }

  async saveDraft(userId: number, dto: SaveDraftDto) {
    return this.prisma.playerDraft.upsert({
      where: { userId },
      create: { userId, step: dto.step, data: dto.data },
      update: { step: dto.step, data: dto.data },
    });
  }

  async deleteDraft(userId: number) {
    await this.prisma.playerDraft.deleteMany({ where: { userId } });
  }

  async findMyProfile(userId: number) {
    return this.findProfileWithRelations(userId);
  }

  async updateMyProfile(userId: number, dto: UpdatePlayerDto) {
    await this.screenPlayerText(dto, userId);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await this.prisma.$transaction(async (tx: any) => {
      await lockProfileForScore(tx, 'player', userId, 'userId');
      const existing = await tx.playerProfile.findUnique({ where: { userId } });
      if (!existing) throw new NotFoundException('Player profile not found');
      this.assertIdentityFieldsMutable(existing, dto);
      const playerId = existing.id;
      const data: any = this.buildPlayerData({
        ...dto,
        realName: dto.realName ?? existing.realName,
        idNumber: dto.idNumber ?? this.decryptIdNumber(existing.idNumber),
      });
      delete data.auditStatus;
      delete data.residenceProvince;
      delete data.residenceCity;
      Object.assign(data, playerResidenceData(dto, existing));
      if (existing.identityVerifiedAt) {
        delete data.realName;
        delete data.idNumber;
        await tx.playerProfile.update({ where: { id: playerId }, data });
      } else {
        const updated = await tx.playerProfile.updateMany({
          where: { id: playerId, identityVerifiedAt: null },
          data,
        });
        if (updated.count === 0) {
          throw new ConflictException('实名认证状态已更新，请刷新后重试');
        }
      }

      await tx.playerProfile.updateMany({ where: { id: playerId, ...PUBLIC_PROFILE_WHERE }, data: { auditStatus: 0 } });
      await this.syncRelations(tx, playerId, dto);
      await refreshProfileScore(tx, 'player', playerId);

      // Clean up draft after successful update
      await tx.playerDraft.deleteMany({ where: { userId } });

    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    return this.findProfileWithRelations(userId);
  }

  async patchMyProfile(userId: number, dto: PatchPlayerDto) {
    await this.screenPlayerText(dto, userId);

    const data: any = {};

    // Only include non-undefined scalar fields
    if (dto.realName !== undefined) data.realName = dto.realName;
    if (dto.nationality !== undefined) data.nationality = dto.nationality;
    if (dto.idNumber !== undefined) data.idNumber = this.encryptIdNumber(dto.idNumber);
    if (dto.gender !== undefined) data.gender = dto.gender;
    if (dto.birthDate !== undefined) data.birthDate = new Date(dto.birthDate);
    if (dto.height !== undefined) data.height = dto.height;
    if (dto.weight !== undefined) data.weight = dto.weight;
    if (dto.preferredFoot !== undefined) data.preferredFoot = dto.preferredFoot;
    if (dto.hukouProvince !== undefined) data.hukouProvince = dto.hukouProvince;
    if (dto.hukouCity !== undefined) data.hukouCity = dto.hukouCity;
    if (dto.hukouDistrict !== undefined) data.hukouDistrict = dto.hukouDistrict;
    if (dto.hukouStreet !== undefined) data.hukouStreet = dto.hukouStreet;
    if (dto.currentLocations !== undefined) data.currentLocations = dto.currentLocations;
    if (dto.educationStatus !== undefined) data.educationStatus = dto.educationStatus;
    if (dto.educationDetail !== undefined) data.educationDetail = dto.educationDetail;
    if (dto.socialInsurance !== undefined) data.socialInsurance = dto.socialInsurance;
    if (dto.insuranceLocation !== undefined) data.insuranceLocation = dto.insuranceLocation;
    if (dto.propertyLocations !== undefined) data.propertyLocations = dto.propertyLocations;
    if (dto.matchTypes !== undefined) data.matchTypes = dto.matchTypes;
    if (dto.careerStatus !== undefined) data.careerStatus = dto.careerStatus;
    if (dto.lastContractEnd !== undefined) data.lastContractEnd = dto.lastContractEnd ? new Date(dto.lastContractEnd) : null;
    if (dto.contractProofUrl !== undefined) data.contractProofUrl = dto.contractProofUrl;
    if (dto.playedLastYear !== undefined) data.playedLastYear = dto.playedLastYear;
    if (dto.latestTeam !== undefined) data.latestTeam = dto.latestTeam;
    if (dto.residenceLocation !== undefined) data.residenceLocation = dto.residenceLocation;
    if (dto.nationalTeamExp !== undefined) data.nationalTeamExp = dto.nationalTeamExp;
    if (dto.proLeagues !== undefined) data.proLeagues = dto.proLeagues;
    Object.assign(data, playerHighlightsData(dto));
    if (dto.availabilityTypes !== undefined) data.availabilityTypes = dto.availabilityTypes;
    if (dto.socialQrUrl !== undefined) data.socialQrUrl = dto.socialQrUrl;
    if (dto.posterPhotoUrl !== undefined) data.posterPhotoUrl = dto.posterPhotoUrl;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await this.prisma.$transaction(async (tx: any) => {
      await lockProfileForScore(tx, 'player', userId, 'userId');
      const existing = await tx.playerProfile.findUnique({ where: { userId } });

      let profile;
      Object.assign(data, playerResidenceData(dto, existing));
      if (existing) {
        if (dto.positionIds !== undefined || dto.tacticalRoleIds !== undefined || dto.careers !== undefined) data.updatedAt = new Date();
        this.assertIdentityFieldsMutable(existing, dto);
        const touchesIdentity = dto.realName !== undefined || dto.idNumber !== undefined;
        if (existing.identityVerifiedAt) {
          delete data.realName;
          delete data.idNumber;
          profile = await tx.playerProfile.update({ where: { userId }, data });
        } else if (touchesIdentity) {
          const updated = await tx.playerProfile.updateMany({
            where: { userId, identityVerifiedAt: null },
            data,
          });
          if (updated.count === 0) {
            throw new ConflictException('实名认证状态已更新，请刷新后重试');
          }
          profile = await tx.playerProfile.findUnique({ where: { userId } });
        } else {
          profile = await tx.playerProfile.update({ where: { userId }, data });
        }
      } else {
        // Create requires all non-nullable fields; fill defaults for missing ones
        profile = await tx.playerProfile.create({
          data: {
            userId,
            realName: '',
            nationality: '中国',
            idNumber: '',
            gender: 1,
            birthDate: new Date('2000-01-01'),
            height: 170,
            weight: 65,
            preferredFoot: '右脚',
            hukouProvince: '',
            matchTypes: [],
            auditStatus: 0,
            ...data,
          },
        });

        // First-time creation grants the 'player' role and points the user
        // at it if they had no active role yet (mirrors team creation).
        await tx.userRole.upsert({
          where: { userId_role: { userId, role: 'player' } },
          create: { userId, role: 'player' },
          update: {},
        });
        const user = await tx.user.findUnique({ where: { id: userId } });
        if (user && user.userType === 0) {
          await tx.user.update({ where: { id: userId }, data: { userType: 1 } });
        }
      }

      if (dto.positionIds !== undefined) {
        await tx.playerPositionRelation.deleteMany({ where: { playerId: profile.id } });
        if (dto.positionIds.length) {
          await tx.playerPositionRelation.createMany({
            data: dto.positionIds.map((positionId) => ({ playerId: profile.id, positionId })),
          });
        }
      }

      if (dto.tacticalRoleIds !== undefined) {
        await tx.playerTacticalRoleRelation.deleteMany({ where: { playerId: profile.id } });
        if (dto.tacticalRoleIds.length) {
          await tx.playerTacticalRoleRelation.createMany({
            data: dto.tacticalRoleIds.map((tacticalRoleId) => ({ playerId: profile.id, tacticalRoleId })),
          });
        }
      }

      if (dto.careers !== undefined) {
        await tx.playerCareer.deleteMany({ where: { playerId: profile.id } });
        if (dto.careers.length) {
          await tx.playerCareer.createMany({
            data: dto.careers.map((career, index) => ({
              playerId: profile.id,
              category: career.category,
              teamName: career.teamName,
              startDate: career.startDate ? new Date(career.startDate) : null,
              endDate: career.endDate ? new Date(career.endDate) : null,
              appearances: career.appearances ?? null,
              honors: career.honors ?? null,
              sortOrder: index,
            })),
          });
        }
      }
      await refreshProfileScore(tx, 'player', profile.id);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    return this.findProfileWithRelations(userId);
  }

  async submitForReview(userId: number) {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { userId },
      include: { positions: true },
    });
    if (!profile) throw new NotFoundException('请先填写球员信息');

    const missing: string[] = [];
    if (!profile.realName) missing.push('真实姓名');
    if (!profile.birthDate) missing.push('出生日期');
    if (!profile.hukouProvince) missing.push('户籍省份');
    if (!profile.matchTypes || (profile.matchTypes as any[]).length === 0) missing.push('比赛类型');
    if (!profile.positions.length) missing.push('场上位置');

    if (missing.length) {
      throw new BadRequestException(`请先完成必填信息：${missing.join('、')}`);
    }

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.playerProfile.updateMany({
        where: { userId, ...profileReviewWhere(profile) },
        data: profileReviewData(profile, true),
      });
      if (!updated.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      await openProfileReview(tx, 'player', profile.id, userId);
    });
  }

  async cancelReview(userId: number) {
    const profile = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('请先创建球员资料');
    if (profile.auditStatus === 1) throw new BadRequestException('已认证的资料不能取消');
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.playerProfile.updateMany({
        where: { userId, ...profileReviewWhere(profile) },
        data: profileReviewData(profile, false),
      });
      if (!updated.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      await finishProfileReview(tx, 'player', profile.id, 'cancel');
    });
  }

  async findAll(filterDto: PlayerFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = filterDto;
    const where: any = { AND: [PUBLIC_PROFILE_WHERE] };
    const positionIds = filterDto.positionIds?.length
      ? filterDto.positionIds
      : filterDto.positionId != null
        ? [filterDto.positionId]
        : [];
    const matchTypes = filterDto.matchTypes?.length
      ? filterDto.matchTypes
      : filterDto.matchType
        ? [filterDto.matchType]
        : [];
    const availabilityTypes = filterDto.availabilityTypes?.length
      ? filterDto.availabilityTypes
      : filterDto.availabilityType
        ? [filterDto.availabilityType]
        : [];

    const residence = filterDto.regionType === 'residence';
    const regionGroups: Partial<Record<'hukou' | 'residence', BrowseRegion[]>> | undefined =
      filterDto.hukouRegions !== undefined || filterDto.residenceRegions !== undefined
        ? { hukou: filterDto.hukouRegions, residence: filterDto.residenceRegions }
        : filterDto.regions !== undefined ? { [residence ? 'residence' : 'hukou']: filterDto.regions } : undefined;
    if (regionGroups) {
      for (const [type, regions] of Object.entries(regionGroups)) {
        if (regions?.length) where.AND.push({ OR: regions.map(region => {
          const city = browseRegionCity(region);
          return type === 'residence' ? playerResidenceWhere(region.province, city)
            : { hukouProvince: region.province, ...(city ? { hukouCity: city } : {}) };
        }) });
      }
    } else if (residence && filterDto.province) {
      where.AND.push(playerResidenceWhere(filterDto.province, filterDto.city));
    } else {
      if (filterDto.province) where.AND.push({ [residence ? 'residenceProvince' : 'hukouProvince']: filterDto.province });
      if (filterDto.city) where.AND.push({ [residence ? 'residenceCity' : 'hukouCity']: filterDto.city });
      if (!residence && filterDto.district) where.AND.push({ hukouDistrict: filterDto.district });
    }
    if (filterDto.careerStatus) where.AND.push({ careerStatus: filterDto.careerStatus });
    if (matchTypes.length) {
      where.AND.push({
        OR: matchTypes.map((matchType) => ({ matchTypes: { array_contains: matchType } })),
      });
    }
    if (availabilityTypes.length) {
      where.AND.push({
        OR: availabilityTypes.map((availabilityType) => ({ availabilityTypes: { array_contains: availabilityType } })),
      });
    }
    if (positionIds.length) {
      where.AND.push({ positions: { some: { positionId: { in: positionIds } } } });
    }
    if (filterDto.keyword) {
      where.AND.push({
        OR: [
          { realName: { contains: filterDto.keyword } },
          { latestTeam: { contains: filterDto.keyword } },
        ],
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const { items, total } = await rankedProfilePage(page, pageSize,
        rank => tx.playerProfile.count({ where: { ...where, AND: [...where.AND, rank] } }),
        (rank, skip, take) => tx.playerProfile.findMany({
          where: { ...where, AND: [...where.AND, rank] },
          include: { positions: { include: { position: true } }, user: { select: { ...USER_AVATAR_SELECT, lastActiveAt: true } } },
          skip, take, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
      );
      return { items: items.map(item => this.sanitizePublicProfile(item)), total, page, pageSize };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async lookup(keyword: string) {
    const kw = (keyword ?? '').trim();
    if (!kw) return { items: [] };
    // Invite lookup includes pending/rejected profiles, but never taken-down ones.
    // Normalize whitespace for exact phone matching; preserve name keywords.
    const phoneKw = kw.replace(/\s+/g, '');
    const items = await this.prisma.playerProfile.findMany({
      where: {
        ...PUBLIC_PROFILE_WHERE,
        OR: [
          { realName: { contains: kw } },
          { user: { nickname: { contains: kw } } },
          { user: { phone: phoneKw } },
        ],
      },
      select: {
        id: true,
        realName: true,
        residenceLocation: true,
        residenceProvince: true,
        residenceCity: true,
        isVerified: true,
        user: { select: USER_AVATAR_SELECT },
      },
      take: 20,
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async findOne(id: number, userId?: number) {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { id },
      include: {
        positions: { include: { position: true } },
        tacticalRoles: { include: { tacticalRole: true } },
        careers: { orderBy: { sortOrder: 'asc' } },
        user: { select: USER_AVATAR_SELECT },
      },
    });
    if (!profile) throw new NotFoundException('Player not found');

    if (profile.auditStatus === 3 && profile.userId !== userId) {
      throw new ForbiddenException('Profile not accessible');
    }

    return this.sanitizePublicProfile(profile);
  }
}
