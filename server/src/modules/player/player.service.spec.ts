jest.mock('../../common/utils/discovery-ranking', () => ({ rankedProfilePage: async (page: number, pageSize: number, count: any, find: any) => ({ items: await find({}, (page - 1) * pageSize, pageSize), total: await count({}) }) }));
jest.mock('../../common/utils/profile-score', () => ({ refreshProfileScore: jest.fn(), lockProfileForScore: jest.fn() }));
import { ConfigService } from '@nestjs/config';
import { PlayerService } from './player.service';
import { USER_AVATAR_SELECT } from '../../common/types/user-avatar.select';
import { playerResidenceWhere } from '../../common/utils/player-residence';
import { CreatePlayerDto } from './dto/create-player.dto';
import { UpdatePlayerDto } from './dto/update-player.dto';
import { decrypt, encrypt } from '../../common/utils/encryption';

describe('PlayerService', () => {
  const key = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  function createService(prisma = {} as any) {
    prisma.$transaction ||= jest.fn((callback: any) => callback(prisma));
    prisma.profileReview ||= { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() };
    const config = {
      getOrThrow: jest.fn().mockReturnValue(key),
    } as unknown as ConfigService;

    return new PlayerService(
      prisma,
      config,
      { assertTextSafe: jest.fn() } as any,
    );
  }

  describe('region browse', () => {
    it('ANDs hukou and residence groups, ORs selections within each, and ignores legacy filters', async () => {
      const prisma = { playerProfile: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
      await createService(prisma).findAll({
        hukouRegions: [{ province: '广东省', city: '深圳市' }, { province: '上海市', city: '徐汇区' }],
        residenceRegions: [{ province: '浙江省', city: '杭州市' }],
        regions: [{ province: '忽略省' }], province: '忽略省', regionType: 'residence',
      });
      const where = prisma.playerProfile.findMany.mock.calls[0][0].where;
      expect(where.AND).toContainEqual({ OR: [{ hukouProvince: '广东省', hukouCity: '深圳市' }, { hukouProvince: '上海市' }] });
      expect(where.AND).toContainEqual({ OR: [playerResidenceWhere('浙江省', '杭州市')] });
      expect(prisma.playerProfile.count.mock.calls[0][0].where).toEqual(where);
      expect(JSON.stringify(where)).not.toContain('忽略');
    });

    it.each(['hukouRegions', 'residenceRegions'] as const)('treats an explicit empty %s as nationwide without legacy fallback', async field => {
      const prisma = { playerProfile: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
      await createService(prisma).findAll({ [field]: [], regions: [{ province: '忽略省' }], province: '忽略省' });
      expect(JSON.stringify(prisma.playerProfile.findMany.mock.calls[0][0].where)).not.toContain('忽略');
    });

    it('returns the recorded account activity for browse cards without private user fields', async () => {
      const user = { id: 7, nickname: '球员', avatarUrl: '', lastActiveAt: new Date('2026-11-17T01:00:00Z') };
      const prisma = { playerProfile: { findMany: jest.fn().mockResolvedValue([{ id: 11, auditStatus: 1, user }]), count: jest.fn().mockResolvedValue(1) } };
      const result = await createService(prisma).findAll({});
      expect(prisma.playerProfile.findMany.mock.calls[0][0].include.user.select).toEqual({ ...USER_AVATAR_SELECT, lastActiveAt: true });
      expect(result.items[0].user).toEqual(user);
    });

    it.each(['hukou', 'residence'] as const)('keeps %s province and city pairs inside OR and overrides legacy fields', async regionType => {
      const prisma = { playerProfile: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
      await createService(prisma).findAll({ regionType, province: '忽略省', district: '忽略区', regions: [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }, { province: '上海市', city: '徐汇区' }] });
      const where = prisma.playerProfile.findMany.mock.calls[0][0].where;
      const prefix = regionType === 'hukou' ? 'hukou' : 'residence';
      expect(where.AND).toContainEqual({ OR: regionType === 'residence'
        ? [playerResidenceWhere('广东省'), playerResidenceWhere('浙江省', '杭州市'), playerResidenceWhere('上海市')]
        : [{ [prefix + 'Province']: '广东省' }, { [prefix + 'Province']: '浙江省', [prefix + 'City']: '杭州市' }, { [prefix + 'Province']: '上海市' }] });
      expect(JSON.stringify(where)).not.toContain('忽略');
    });

    it('treats an empty region list as nationwide even with old region fields', async () => {
      const prisma = { playerProfile: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
      await createService(prisma).findAll({ regions: [], province: '忽略省', city: '忽略市' });
      expect(JSON.stringify(prisma.playerProfile.findMany.mock.calls[0][0].where)).not.toContain('忽略');
    });

    it.each([undefined, 'hukou', 'residence'] as const)('queries only the selected region type: %s', async (regionType) => {
      const prisma = { playerProfile: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
      await createService(prisma).findAll({ regionType, province: '广东省', city: '深圳市' });
      const where = prisma.playerProfile.findMany.mock.calls[0][0].where;
      expect(where.AND).toEqual(expect.arrayContaining(regionType === 'residence'
        ? [playerResidenceWhere('广东省', '深圳市')]
        : [{ hukouProvince: '广东省' }, { hukouCity: '深圳市' }]));
      expect(JSON.stringify(where)).not.toContain(regionType === 'residence' ? 'hukouProvince' : 'residenceProvince');
    });
  });

  describe('updateMyProfile', () => {
    it('updates other fields without resubmitting a verified name or ID number', async () => {
      const existing = {
        id: 11,
        userId: 7,
        realName: '张三',
        idNumber: encrypt('11010519491231002X', key),
        identityVerifiedAt: new Date(),
      };
      const tx = {
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue(existing),
          update: jest.fn().mockResolvedValue(existing),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        playerPositionRelation: { deleteMany: jest.fn(), createMany: jest.fn() },
        playerTacticalRoleRelation: { deleteMany: jest.fn() },
        playerCareer: { deleteMany: jest.fn() },
        playerDraft: { deleteMany: jest.fn() },
      };
      const prisma = {
        $transaction: jest.fn((callback) => callback(tx)),
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue({
            ...existing,
            nationality: '中国',
            positions: [],
            tacticalRoles: [],
            careers: [],
          }),
        },
      };
      const service = createService(prisma);
      const dto = {
        nationality: '中国',
        gender: 1,
        birthDate: '2000-01-01',
        height: 180,
        weight: 75,
        preferredFoot: '右脚',
        hukouProvince: '北京',
        matchTypes: ['11人制'],
        positionIds: [1],
      } as UpdatePlayerDto;

      const result = await service.updateMyProfile(7, dto);

      const data = tx.playerProfile.update.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('realName');
      expect(data).not.toHaveProperty('idNumber');
      expect(data.nationality).toBe('中国');
      expect(result?.idNumber).toBeUndefined();
      expect((result as any)?.idNumberMasked).toBe('110***********002X');
    });
  });

  describe('buildPlayerData', () => {
    it('maps dto fields and converts date fields correctly', () => {
      const service = createService();
      const dto: CreatePlayerDto = {
        realName: '张三',
        nationality: '中国',
        idNumber: '110101200001011234',
        gender: 1,
        birthDate: '2000-01-01',
        height: 180,
        weight: 75,
        preferredFoot: '右脚',
        hukouProvince: '北京市',
        hukouCity: '北京市',
        hukouDistrict: '朝阳区',
        hukouStreet: 'XX街道',
        currentLocations: ['北京'],
        educationStatus: '本科',
        educationDetail: '体育学院',
        socialInsurance: '有',
        insuranceLocation: '北京',
        propertyLocations: ['北京'],
        matchTypes: ['11人制'],
        careerStatus: '现役',
        lastContractEnd: '2025-12-31',
        contractProofUrl: 'https://example.com/proof.jpg',
        playedLastYear: true,
        latestTeam: '某某队',
        nationalTeamExp: ['国青'],
        proLeagues: ['中超'],
        proHighlights: ['职业亮点'],
        amateurHighlights: ['业余亮点'],
        campusHighlights: ['校园亮点'],
        availabilityTypes: ['周末'],
        socialQrUrl: 'https://example.com/qr.jpg',
        positionIds: [1, 2],
        tacticalRoleIds: [3],
        careers: [
          {
            category: '职业',
            teamName: '球队A',
            startDate: '2020-01-01',
            endDate: '2021-01-01',
            appearances: 10,
            honors: '冠军',
          },
        ],
      };

      const data = (service as any).buildPlayerData(dto);

      expect(data.realName).toBe(dto.realName);
      expect(data.nationality).toBe(dto.nationality);
      expect(data.idNumber).not.toBe(dto.idNumber);
      expect(decrypt(data.idNumber, key)).toBe(dto.idNumber);
      expect(data.birthDate).toEqual(new Date('2000-01-01'));
      expect(data.lastContractEnd).toEqual(new Date('2025-12-31'));
      expect(data.matchTypes).toEqual(['11人制']);
      expect(data.availabilityTypes).toEqual(['周末']);
      expect(data.auditStatus).toBe(0);
    });

    it('maps nullable optional fields to null/undefined as expected', () => {
      const service = createService();
      const dto = {
        realName: '李四',
        nationality: '中国',
        idNumber: '110101199901019999',
        gender: 1,
        birthDate: '1999-01-01',
        height: 175,
        weight: 70,
        preferredFoot: '左脚',
        hukouProvince: '广东省',
        matchTypes: [],
        positionIds: [],
        lastContractEnd: undefined,
        currentLocations: null,
        propertyLocations: null,
        nationalTeamExp: null,
        proLeagues: null,
        availabilityTypes: null,
      } as unknown as CreatePlayerDto;

      const data = (service as any).buildPlayerData(dto);

      expect(data.lastContractEnd).toBeNull();
      expect(data.currentLocations).toBeUndefined();
      expect(data.propertyLocations).toBeUndefined();
      expect(data.nationalTeamExp).toBeUndefined();
      expect(data.proLeagues).toBeUndefined();
      expect(data.availabilityTypes).toBeUndefined();
      expect(data.auditStatus).toBe(0);
    });
  });

  describe('patchMyProfile', () => {
    it('rejects identity changes after successful verification', async () => {
      const tx = {
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 11,
            userId: 7,
            realName: '张三',
            idNumber: encrypt('11010519491231002X', key),
            identityVerifiedAt: new Date(),
          }),
        },
      };
      const prisma = { $transaction: jest.fn((callback) => callback(tx)) };
      const service = createService(prisma);

      await expect(service.patchMyProfile(7, { realName: '李四' }))
        .rejects.toThrow('实名认证成功后，姓名和身份证号不可修改');
    });

    it('rejects when verification wins a concurrent identity update', async () => {
      const tx = {
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 11,
            userId: 7,
            realName: '张三',
            idNumber: encrypt('11010519491231002X', key),
            identityVerifiedAt: null,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      const prisma = { $transaction: jest.fn((callback) => callback(tx)) };
      const service = createService(prisma);

      await expect(service.patchMyProfile(7, { realName: '李四' }))
        .rejects.toThrow('实名认证状态已更新，请刷新后重试');
    });

    it('returns a full profile with careers after replacing career rows', async () => {
      const userId = 7;
      const tx = {
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue({ id: 11, userId }),
          update: jest.fn().mockResolvedValue({ id: 11, userId }),
        },
        playerCareer: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      const profile = {
        id: 11,
        userId,
        idNumber: 'plain-id',
        positions: [],
        tacticalRoles: [],
        careers: [{ category: '职业', teamName: '球队A', sortOrder: 0 }],
      };
      const prisma = {
        $transaction: jest.fn((callback) => callback(tx)),
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue(profile),
        },
      };
      const service = createService(prisma);

      const result = await service.patchMyProfile(userId, {
        latestTeam: '球队A',
        careers: [
          {
            category: '职业',
            teamName: '球队A',
            startDate: '2020-01-01',
            appearances: 12,
            honors: 'MVP',
          },
        ],
      } as any);

      expect(tx.playerCareer.deleteMany).toHaveBeenCalledWith({ where: { playerId: 11 } });
      expect(tx.playerCareer.createMany).toHaveBeenCalledWith({
        data: [
          {
            playerId: 11,
            category: '职业',
            teamName: '球队A',
            startDate: new Date('2020-01-01'),
            endDate: null,
            appearances: 12,
            honors: 'MVP',
            sortOrder: 0,
          },
        ],
      });
      expect(prisma.playerProfile.findUnique).toHaveBeenCalledWith({
        where: { userId },
        include: {
          positions: { include: { position: true } },
          tacticalRoles: { include: { tacticalRole: true } },
          careers: { orderBy: { sortOrder: 'asc' } },
          user: { select: USER_AVATAR_SELECT },
        },
      });
      expect(result?.careers).toEqual(profile.careers);
    });
  });

  describe('findMyProfile', () => {
    it('masks the ID number after successful identity verification', async () => {
      const prisma = {
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 11,
            userId: 7,
            realName: '张三',
            idNumber: encrypt('11010519491231002X', key),
            identityVerifiedAt: new Date(),
            identityVerificationRequestId: 'request-secret',
            identityVerificationInProgressAt: new Date(),
            identityVerifyAttemptDate: new Date(),
            identityVerifyAttemptCount: 2,
            positions: [],
            tacticalRoles: [],
            careers: [],
          }),
        },
      };
      const service = createService(prisma);

      const result = await service.findMyProfile(7);

      expect(result?.idNumber).toBeUndefined();
      expect((result as any)?.idNumberMasked).toBe('110***********002X');
      expect(result).not.toHaveProperty('identityVerificationRequestId');
      expect(result).not.toHaveProperty('identityVerificationInProgressAt');
      expect(result).not.toHaveProperty('identityVerifyAttemptCount');
    });
  });

  describe('review status writes', () => {
    const reviewProfile = {
      auditStatus: 0, takedownReviewPending: false, updatedAt: new Date(0),
      realName: '张三', idNumber: '', identityVerifiedAt: null, isVerified: false,
      birthDate: new Date('2000-01-01'), hukouProvince: '北京',
      matchTypes: ['11人制'], positions: [{ id: 1 }],
    };

    it('allows profile review without an ID number or real-name verification', async () => {
      const prisma = { playerProfile: {
        findUnique: jest.fn().mockResolvedValue(reviewProfile),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      } };
      await expect(createService(prisma).submitForReview(7)).resolves.toBeUndefined();
      expect(prisma.playerProfile.updateMany).toHaveBeenCalledWith({ where: { userId: 7, auditStatus: 0, takedownReviewPending: false, updatedAt: new Date(0) }, data: { auditStatus: 0, takedownReviewPending: false, rejectReason: null } });
    });

    it('clears the previous rejection reason on cancellation', async () => {
      const prisma = { playerProfile: {
        findUnique: jest.fn().mockResolvedValue({ auditStatus: 0, rejectReason: '旧原因' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      } };
      await createService(prisma).cancelReview(7);
      expect(prisma.playerProfile.updateMany).toHaveBeenCalledWith({ where: { userId: 7, auditStatus: 0 }, data: { auditStatus: 2, takedownReviewPending: false, rejectReason: null } });
    });

    it.each(['realName', 'birthDate', 'hukouProvince', 'matchTypes', 'positions'])(
      'still rejects incomplete %s independently of identity verification', async (field) => {
        const prisma = { playerProfile: {
          findUnique: jest.fn().mockResolvedValue({ ...reviewProfile, [field]: field === 'matchTypes' || field === 'positions' ? [] : null }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        } };
        await expect(createService(prisma).submitForReview(7)).rejects.toThrow('请先完成必填信息');
        expect(prisma.playerProfile.updateMany).not.toHaveBeenCalled();
      },
    );

    it('does not return the raw profile row after submit or cancel', async () => {
      const raw = {
        id: 11,
        realName: '张三',
        idNumber: 'encrypted-id',
        birthDate: new Date(),
        hukouProvince: '北京',
        matchTypes: ['11人制'],
        positions: [{ id: 1 }],
        identityVerificationRequestId: 'request-secret',
        identityVerifyAttemptCount: 2,
      };
      const prisma = {
        playerProfile: {
          findUnique: jest.fn().mockResolvedValue(raw),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      const service = createService(prisma);

      await expect(service.submitForReview(7)).resolves.toBeUndefined();
      await expect(service.cancelReview(7)).resolves.toBeUndefined();
    });
  });

  describe('lookup', () => {
    it('returns empty without querying when keyword is blank', async () => {
      const prisma = { playerProfile: { findMany: jest.fn() } };
      const service = createService(prisma);

      const result = await service.lookup('   ');

      expect(result).toEqual({ items: [] });
      expect(prisma.playerProfile.findMany).not.toHaveBeenCalled();
    });

    it('finds players regardless of audit status (no auditStatus filter)', async () => {
      const unapproved = {
        id: 5,
        realName: '王五',
        auditStatus: 2,
        user: { nickname: '小五', avatarUrl: null },
      };
      const prisma = {
        playerProfile: { findMany: jest.fn().mockResolvedValue([unapproved]) },
      };
      const service = createService(prisma);

      const result = await service.lookup('王五');

      expect(result.items).toEqual([unapproved]);
      const where = prisma.playerProfile.findMany.mock.calls[0][0].where;
      expect(where.auditStatus).toEqual({ not: 3 });
      expect(where.OR).toEqual([
        { realName: { contains: '王五' } },
        { user: { nickname: { contains: '王五' } } },
        { user: { phone: '王五' } },
      ]);
    });

    it('strips whitespace from the keyword for exact phone matching', async () => {
      const prisma = {
        playerProfile: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const service = createService(prisma);

      await service.lookup(' 182 2180 4119 ');

      const where = prisma.playerProfile.findMany.mock.calls[0][0].where;
      expect(where.OR).toContainEqual({ user: { phone: '18221804119' } });
      expect(where.OR).toContainEqual({ realName: { contains: '182 2180 4119' } });
    });
  });

  describe('findOne', () => {
    const makePrisma = (profile: any) => ({
      playerProfile: {
        findUnique: jest.fn().mockResolvedValue(profile),
      },
    });

    it('returns an approved profile to any viewer', async () => {
      const prisma = makePrisma({ id: 1, userId: 10, auditStatus: 1 });
      const service = createService(prisma);

      const data = await service.findOne(1, 99);

      expect(data.id).toBe(1);
      expect((data as any).idNumber).toBeUndefined();
    });

    it('returns an unapproved profile to its owner', async () => {
      const prisma = makePrisma({ id: 1, userId: 10, auditStatus: 0 });
      const service = createService(prisma);

      const data = await service.findOne(1, 10);

      expect(data.id).toBe(1);
    });

    it.each([0, 1, 2])('returns visible status %i to anonymous and other viewers', async (auditStatus) => {
      const service = createService(makePrisma({ id: 1, userId: 10, auditStatus }));
      await expect(service.findOne(1)).resolves.toMatchObject({ id: 1 });
      await expect(service.findOne(1, 99)).resolves.toMatchObject({ id: 1 });
    });

    it('hides a taken-down profile from other accounts', async () => {
      const service = createService(makePrisma({ id: 1, userId: 10, auditStatus: 3 }));
      await expect(service.findOne(1, 99)).rejects.toThrow('Profile not accessible');
      await expect(service.findOne(1)).rejects.toThrow('Profile not accessible');
      await expect(service.findOne(1, 10)).resolves.toMatchObject({ id: 1 });
    });
  });
});
