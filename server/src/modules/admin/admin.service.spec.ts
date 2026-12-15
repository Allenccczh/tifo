jest.mock('../../common/utils/profile-score', () => ({ refreshProfileScore: jest.fn(), lockProfileForScore: jest.fn() }));
import 'reflect-metadata';
import { AdminService } from './admin.service';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: any;
  let fileService: any;
  let configService: any;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn(),
      agentProfile: { count: jest.fn().mockResolvedValue(2), findUnique: jest.fn(), update: jest.fn() },
      user: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      playerProfile: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      teamProfile: { count: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      match: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
      position: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
      tacticalRole: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
      competition: { create: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
      roleCategory: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
      job: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
      adBanner: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
      fileRecord: { count: jest.fn(), findMany: jest.fn() },
      auditLog: { count: jest.fn(), findMany: jest.fn(), create: jest.fn() },
      profileReview: { updateMany: jest.fn() },
      userRole: { count: jest.fn(), create: jest.fn(), deleteMany: jest.fn() },
    };
    prisma.$transaction = jest.fn((cb: any) => cb(prisma));
    fileService = { restoreFiles: jest.fn() };
    configService = {
      getOrThrow: jest
        .fn()
        .mockReturnValue(
          '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        ),
    };
    service = new AdminService(prisma, fileService, configService);
  });

  describe('getDashboardStats', () => {
    it('returns aggregated counts', async () => {
      prisma.user.count.mockResolvedValue(100);
      prisma.playerProfile.count
        .mockResolvedValueOnce(50)  // totalPlayers
        .mockResolvedValueOnce(5);  // pendingPlayerAudits
      prisma.teamProfile.count
        .mockResolvedValueOnce(20)  // totalTeams
        .mockResolvedValueOnce(3);  // pendingTeamAudits
      // todayNewUsers reuses user.count
      prisma.user.count
        .mockResolvedValueOnce(100)  // totalUsers (first call)
        .mockResolvedValueOnce(2);   // todayNewUsers (second call)

      const stats = await service.getDashboardStats();
      expect(stats).toHaveProperty('totalUsers');
      expect(stats).toHaveProperty('pendingPlayerAudits');
      expect(stats).toHaveProperty('todayNewUsers');
    });
  });

  describe('getUsers', () => {
    it('returns paginated user list', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 1, roleEntries: [{ role: 'player' }] }]);
      prisma.user.count.mockResolvedValue(1);

      const result = await service.getUsers({ page: 1, pageSize: 10 });
      expect(result.items).toHaveLength(1);
      expect(result.items[0].roles).toEqual(['player']);
      expect(result.total).toBe(1);
    });

    it('applies phone filter', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.getUsers({ phone: '138' });
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ phone: { contains: '138' } }) }),
      );
    });

    it('applies role filter via roleEntries', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.getUsers({ role: 'team' });
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ roleEntries: { some: { role: 'team' } } }),
        }),
      );
    });
  });

  describe('auditPlayer / auditTeam transitions', () => {
    it('does not allow restoring a taken-down team through ordinary editing', async () => {
      await expect(service.editTeam(99, 2, { auditStatus: 0 })).rejects.toThrow('审核状态请通过审核操作修改');
      expect(prisma.teamProfile.update).not.toHaveBeenCalled();
    });

    it('restores a taken-down profile through explicit approval', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 1, auditStatus: 3 });

      await service.auditPlayer(99, 1, { action: 'approve' } as any);
      expect(prisma.playerProfile.updateMany).toHaveBeenCalledWith({ where: { id: 1, auditStatus: 3 }, data: { auditStatus: 1, takedownReviewPending: false, rejectReason: null } });
    });
    it('approve sets auditStatus=1 and clears rejectReason', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 1, auditStatus: 0 });


      await service.auditPlayer(99, 1, { action: 'approve' } as any);

      expect(prisma.playerProfile.updateMany).toHaveBeenCalledWith({
        where: { id: 1, auditStatus: 0 },
        data: { auditStatus: 1, takedownReviewPending: false, rejectReason: null },
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'approve', targetType: 'player' }) }),
      );
    });

    it('reject requires a reason', async () => {
      await expect(service.auditPlayer(99, 1, { action: 'reject' } as any)).rejects.toThrow(
        '请填写驳回原因',
      );
    });

    it('takedown moves an approved profile to auditStatus=3', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 1, auditStatus: 1 });


      await service.auditPlayer(99, 1, { action: 'takedown', reason: '违规' } as any);

      expect(prisma.playerProfile.updateMany).toHaveBeenCalledWith({
        where: { id: 1, auditStatus: 1 },
        data: { auditStatus: 3, takedownReviewPending: false, rejectReason: '违规' },
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'takedown' }) }),
      );
    });

    it.each([0, 2])('allows direct takedown of visible status %i', async (auditStatus) => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 2, auditStatus });

      await service.auditTeam(99, 2, { action: 'takedown', reason: '请完善资料' } as any);
      expect(prisma.teamProfile.updateMany).toHaveBeenCalledWith({ where: { id: 2, auditStatus }, data: { auditStatus: 3, takedownReviewPending: false, rejectReason: '请完善资料' } });
    });

    it.each(['reject', 'takedown', 'report_reject'])('cannot restore a taken-down profile via %s', async (action) => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 1, auditStatus: 3 });
      await expect(service.auditPlayer(99, 1, { action, reason: 'reason' } as any)).rejects.toThrow('已下架资料只能重新上架或审核重提资料');
      expect(prisma.playerProfile.update).not.toHaveBeenCalled();
    });

    it('does not overwrite a concurrent takedown or log a failed state change', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 1, auditStatus: 0 });
      prisma.playerProfile.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.auditPlayer(99, 1, { action: 'reject', reason: 'reason' } as any)).rejects.toThrow('资料状态已更新');
      expect(prisma.playerProfile.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('report_reject is a compatible alias for rejection (2)', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 2, auditStatus: 1 });


      await service.auditTeam(99, 2, { action: 'report_reject', reason: '举报：虚假信息' } as any);

      expect(prisma.teamProfile.updateMany).toHaveBeenCalledWith({
        where: { id: 2, auditStatus: 1 },
        data: { auditStatus: 2, takedownReviewPending: false, rejectReason: '举报：虚假信息' },
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'reject', reason: '举报：虚假信息' }),
        }),
      );
    });

    it('report_reject requires a reason', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 1, auditStatus: 1 });
      await expect(
        service.auditPlayer(99, 1, { action: 'report_reject' } as any),
      ).rejects.toThrow('请填写驳回原因');
    });

    it.each(['player', 'team'] as const)('rejects a hidden %s resubmission without restoring visibility', async (domain) => {
      const delegate = domain === 'player' ? prisma.playerProfile : prisma.teamProfile;
      const updatedAt = new Date();
      delegate.findUnique.mockResolvedValue({ id: 1, auditStatus: 3, takedownReviewPending: true, updatedAt });
      delegate.updateMany.mockResolvedValue({ count: 1 });
      await (domain === 'player' ? service.auditPlayer(99, 1, { action: 'reject', reason: '  请完善经历  ' }) : service.auditTeam(99, 1, { action: 'reject', reason: '  请完善经历  ' }));
      expect(delegate.updateMany).toHaveBeenCalledWith({
        where: { id: 1, auditStatus: 3, takedownReviewPending: true, updatedAt },
        data: { auditStatus: 3, takedownReviewPending: false, rejectReason: '请完善经历' },
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
        action: 'reject', beforeData: { auditStatus: 3, takedownReviewPending: true }, afterData: { auditStatus: 3, takedownReviewPending: false },
      }) }));
    });

    it.each(['reject', 'report_reject', 'takedown'] as const)('requires a nonblank reason for %s', async (action) => {
      await expect(service.auditTeam(99, 1, { action, reason: '   ' })).rejects.toThrow(BadRequestException);
      expect(prisma.teamProfile.update).not.toHaveBeenCalled();
    });

    it('rejects attempts to edit the internal resubmission marker', async () => {
      await expect(service.editTeam(99, 2, { takedownReviewPending: true })).rejects.toThrow(BadRequestException);
      expect(prisma.teamProfile.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for a missing profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      await expect(
        service.auditPlayer(99, 999, { action: 'approve' } as any),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('player identity data exposure', () => {
    it('removes ID numbers and verification internals from the admin list', async () => {
      prisma.playerProfile.findMany.mockResolvedValue([{
        id: 5,
        realName: '张三',
        idNumber: 'encrypted-id',
        identityVerifiedAt: new Date(),
        identityVerificationRequestId: 'request-secret',
        identityVerificationInProgressAt: null,
        identityVerifyAttemptDate: new Date(),
        identityVerifyAttemptCount: 2,
      }]);
      prisma.playerProfile.count.mockResolvedValue(1);

      const result = await service.getPlayers({});

      expect(result.items[0]).toEqual(expect.objectContaining({ id: 5, realName: '张三' }));
      expect(result.items[0]).not.toHaveProperty('idNumber');
      expect(result.items[0]).not.toHaveProperty('identityVerificationRequestId');
      expect(result.items[0]).not.toHaveProperty('identityVerifyAttemptCount');
    });
  });

  describe('editPlayer', () => {
    it('rejects direct edits to player V and identity status fields', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 5, identityVerifiedAt: null });

      await expect(service.editPlayer(1, 5, { isVerified: true }))
        .rejects.toThrow(BadRequestException);
      expect(prisma.playerProfile.update).not.toHaveBeenCalled();
    });

    it('rejects identity changes after real-name verification', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({
        id: 5,
        realName: '张三',
        idNumber: '11010519491231002X',
        identityVerifiedAt: new Date(),
      });

      await expect(service.editPlayer(1, 5, { realName: '李四' }))
        .rejects.toThrow(ConflictException);
    });

    it('uses a conditional name update and excludes identity data from audit logs', async () => {
      const before = {
        id: 5,
        realName: '张三',
        idNumber: 'encrypted-id',
        identityVerifiedAt: null,
        identityVerificationRequestId: 'request-secret',
        identityVerificationInProgressAt: null,
        identityVerifyAttemptDate: new Date(),
        identityVerifyAttemptCount: 1,
      };
      const updated = { ...before, realName: '李四' };
      prisma.playerProfile.findUnique
        .mockResolvedValueOnce(before)
        .mockResolvedValueOnce(updated);
      prisma.playerProfile.updateMany.mockResolvedValue({ count: 1 });
      prisma.auditLog.create.mockResolvedValue({});

      await service.editPlayer(1, 5, { realName: '李四' });

      expect(prisma.playerProfile.updateMany).toHaveBeenCalledWith({
        where: { id: 5, identityVerifiedAt: null },
        data: { realName: '李四' },
      });
      const audit = prisma.auditLog.create.mock.calls[0][0].data;
      expect(audit.beforeData).not.toHaveProperty('idNumber');
      expect(audit.beforeData).not.toHaveProperty('identityVerificationRequestId');
      expect(audit.afterData).not.toHaveProperty('identityVerifyAttemptCount');
    });

    it('rejects when identity verification wins the concurrent update', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({
        id: 5,
        realName: '张三',
        identityVerifiedAt: null,
      });
      prisma.playerProfile.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.editPlayer(1, 5, { realName: '李四' }))
        .rejects.toThrow('实名认证状态已更新，请刷新后重试');
    });
  });

  describe('editUser', () => {
    it('updates user and creates audit log', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 5, nickname: 'Old', userType: 1, isActive: true });
      prisma.user.update.mockResolvedValue({ id: 5, nickname: 'New' });
      prisma.auditLog.create.mockResolvedValue({});

      const result = await service.editUser(1, 5, { nickname: 'New' });
      expect(result.nickname).toBe('New');
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });

    it('throws NotFoundException for missing user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.editUser(1, 999, {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('setRoleVerification', () => {
    it('updates team verification and audits the profile', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 7, isVerified: false });
      prisma.teamProfile.update.mockResolvedValue({ id: 7, isVerified: true });

      const result = await service.setRoleVerification(1, 5, 'team', true);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.teamProfile.findUnique).toHaveBeenCalledWith({
        where: { userId: 5 },
        select: { id: true, isVerified: true, updatedAt: true },
      });
      expect(prisma.teamProfile.update).toHaveBeenCalledWith({
        where: { id: 7 },
        data: { isVerified: true },
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          targetType: 'team',
          targetId: 7,
          action: 'verification_update',
          beforeData: { isVerified: false },
          afterData: { isVerified: true },
        }),
      }));
      expect(result).toEqual({ role: 'team', profileId: 7, isVerified: true });
    });

    it.each(['player', 'admin'])('rejects %s verification updates', async (role) => {
      await expect(service.setRoleVerification(1, 5, role, true)).rejects.toThrow(BadRequestException);
    });

    it('rejects a missing team profile', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      await expect(service.setRoleVerification(1, 5, 'team', true)).rejects.toThrow(NotFoundException);
    });

    it.each([true, false])('sets agent verification to %s independently of its review version', async (isVerified) => {
      const updatedAt = new Date('2026-12-02T00:00:00Z');
      prisma.agentProfile.findUnique.mockResolvedValue({ id: 7, isVerified: !isVerified, updatedAt });
      await expect(service.setRoleVerification(1, 5, 'agent', isVerified)).resolves.toEqual({
        role: 'agent', profileId: 7, isVerified,
      });
      expect(prisma.agentProfile.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { isVerified, updatedAt } });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          targetType: 'agent', targetId: 7,
          beforeData: { isVerified: !isVerified }, afterData: { isVerified },
        }),
      }));
    });

    it('does not write or audit an unchanged value', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 8, isVerified: true });
      await expect(service.setRoleVerification(1, 5, 'team', true)).resolves.toEqual({
        role: 'team', profileId: 8, isVerified: true,
      });
      expect(prisma.teamProfile.update).not.toHaveBeenCalled();
      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });
  });

  describe('createMatch', () => {
    it('creates a match', async () => {
      prisma.match.create.mockResolvedValue({ id: 1, homeTeam: 'A' });
      const result = await service.createMatch({ homeTeam: 'A' });
      expect(result.homeTeam).toBe('A');
    });

    it('only forwards editable fields on ordinary create', async () => {
      prisma.match.create.mockResolvedValue({ id: 1 });
      await service.createMatch({ homeTeam: 'A', notifyNewSchedule: true, reminderRequestId: 'ignored' });
      expect(prisma.match.create).toHaveBeenCalledWith({ data: { homeTeam: 'A' } });
    });
  });

  describe('editMatch', () => {
    it('only forwards editable fields on ordinary edit', async () => {
      prisma.match.findUnique.mockResolvedValue({ id: 1, status: 'upcoming' });
      prisma.match.update.mockResolvedValue({ id: 1, status: 'finished' });
      await service.editMatch(1, 1, { status: 'finished', notifyNewSchedule: true, reminderRequestId: 'ignored' });
      expect(prisma.match.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { status: 'finished' } });
    });
  });

  describe('deleteMatch', () => {
    it('deletes match and logs', async () => {
      prisma.match.findUnique.mockResolvedValue({ id: 1 });
      prisma.match.delete.mockResolvedValue({});
      prisma.auditLog.create.mockResolvedValue({});

      const result = await service.deleteMatch(1, 1);
      expect(result.success).toBe(true);
    });

    it('throws NotFoundException for missing match', async () => {
      prisma.match.findUnique.mockResolvedValue(null);
      await expect(service.deleteMatch(1, 999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('dict CRUD', () => {
    it('creates a dict entry', async () => {
      prisma.position.create.mockResolvedValue({ id: 1, name: 'GK' });
      const result = await service.createDictEntry('positions', { name: 'GK' });
      expect(result.name).toBe('GK');
    });

    it('throws BadRequestException for unknown dict type', async () => {
      await expect(service.createDictEntry('unknown', {})).rejects.toThrow(BadRequestException);
    });

    it('deletes a dict entry', async () => {
      prisma.position.findUnique.mockResolvedValue({ id: 1 });
      prisma.position.delete.mockResolvedValue({});
      const result = await service.deleteDictEntry('positions', 1);
      expect(result.success).toBe(true);
    });
  });

  describe('custom competitions (#64)', () => {
    it('groups distinct non-empty values with team counts', async () => {
      prisma.teamProfile.findMany.mockResolvedValue([
        { id: 1, teamName: 'A', customCompetition: '中冠' },
        { id: 2, teamName: 'B', customCompetition: '中冠' },
        { id: 3, teamName: 'C', customCompetition: '  ' },
        { id: 4, teamName: 'D', customCompetition: '市超' },
      ]);
      const result = await service.listCustomCompetitions();
      expect(result).toHaveLength(2);
      const zhongguan = result.find((r) => r.value === '中冠');
      expect(zhongguan?.teamCount).toBe(2);
      expect(zhongguan?.teams.map((t) => t.id)).toEqual([1, 2]);
    });

    it('edits custom text and clears when value is empty', async () => {
      prisma.teamProfile.findMany.mockResolvedValue([
        { id: 1, customCompetition: '中冠' },
      ]);
      prisma.teamProfile.update.mockResolvedValue({});
      const result = await service.editCustomCompetition(99, {
        source: '中冠',
        value: '   ',
      });
      expect(result.updated).toBe(1);
      expect(prisma.teamProfile.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { customCompetition: null },
      });
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });

    it('merges custom value into an existing competition and clears custom text', async () => {
      prisma.competition.findUnique.mockResolvedValue({ id: 5, name: '城市超级联赛' });
      prisma.teamProfile.findMany.mockResolvedValue([
        { id: 1, competitions: [2], customCompetition: '中冠' },
      ]);
      prisma.teamProfile.update.mockResolvedValue({});
      const result = await service.mergeCustomCompetition(99, {
        source: '中冠',
        competitionId: 5,
      });
      expect(result).toEqual({ merged: 1, competitionId: 5 });
      expect(prisma.teamProfile.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { competitions: [2, 5], customCompetition: null },
      });
    });

    it('normalizes/dedups already-mapped ids so the team stays filterable by number', async () => {
      prisma.competition.findUnique.mockResolvedValue({ id: 3 });
      prisma.teamProfile.findMany.mockResolvedValue([
        { id: 1, competitions: [3], customCompetition: '甲A' },
        { id: 2, competitions: ['3'], customCompetition: '甲A' },
      ]);
      prisma.teamProfile.update.mockResolvedValue({});
      await service.mergeCustomCompetition(99, { source: '甲A', competitionId: 3 });
      expect(prisma.teamProfile.update).toHaveBeenNthCalledWith(1, {
        where: { id: 1 },
        data: { competitions: [3], customCompetition: null },
      });
      // legacy string '3' is normalized to number 3 (not left unmatchable)
      expect(prisma.teamProfile.update).toHaveBeenNthCalledWith(2, {
        where: { id: 2 },
        data: { competitions: [3], customCompetition: null },
      });
    });

    it('appends the numeric id while preserving non-numeric legacy entries', async () => {
      prisma.competition.findUnique.mockResolvedValue({ id: 5 });
      prisma.teamProfile.findMany.mockResolvedValue([
        { id: 1, competitions: ['中冠'], customCompetition: '城市超级联赛' },
      ]);
      prisma.teamProfile.update.mockResolvedValue({});
      await service.mergeCustomCompetition(99, { source: '城市超级联赛', competitionId: 5 });
      expect(prisma.teamProfile.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { competitions: ['中冠', 5], customCompetition: null },
      });
    });

    it('throws NotFoundException when merge target is missing', async () => {
      prisma.competition.findUnique.mockResolvedValue(null);
      await expect(
        service.mergeCustomCompetition(99, { source: '中冠', competitionId: 999 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('promotes a custom value into a new competition then merges', async () => {
      prisma.competition.findFirst.mockResolvedValue(null);
      prisma.competition.create.mockResolvedValue({
        id: 10,
        name: '中冠',
        type: 'league',
        level: 'national',
      });
      prisma.teamProfile.findMany.mockResolvedValue([
        { id: 1, competitions: [], customCompetition: '中冠' },
      ]);
      prisma.teamProfile.update.mockResolvedValue({});
      const result = await service.promoteCustomCompetition(99, {
        source: '中冠',
        type: 'league',
        level: 'national',
      });
      expect(prisma.competition.create).toHaveBeenCalledWith({
        data: { name: '中冠', type: 'league', level: 'national', sortOrder: 0 },
      });
      expect(result.merged).toBe(1);
      expect(result.competition.id).toBe(10);
      expect(prisma.teamProfile.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { competitions: [10], customCompetition: null },
      });
    });

    it('rejects promote when a competition with the same name/type exists', async () => {
      prisma.competition.findFirst.mockResolvedValue({ id: 7, name: '中冠' });
      await expect(
        service.promoteCustomCompetition(99, {
          source: '中冠',
          type: 'league',
          level: 'national',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.competition.create).not.toHaveBeenCalled();
    });
  });

  describe('getFiles', () => {
    it('returns paginated file list', async () => {
      prisma.fileRecord.findMany.mockResolvedValue([{ id: 1 }]);
      prisma.fileRecord.count.mockResolvedValue(1);
      const result = await service.getFiles({ page: 1 });
      expect(result.items).toHaveLength(1);
    });
  });

  describe('getAuditLogs', () => {
    it('returns paginated audit log list', async () => {
      prisma.auditLog.findMany.mockResolvedValue([{ id: 1 }]);
      prisma.auditLog.count.mockResolvedValue(1);
      const result = await service.getAuditLogs({ page: 1 });
      expect(result.items).toHaveLength(1);
    });
  });

  describe('job admin', () => {
    it('getJobs filters by auditStatus', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.getJobs({ auditStatus: 0 } as any);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { auditStatus: 0 } }),
      );
    });

    it('editJob writes an audit log', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, title: 'old' });
      prisma.job.update.mockResolvedValue({ id: 1, title: 'new' });

      await service.editJob(99, 1, { title: 'new' });

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            targetType: 'job',
            targetId: 1,
            action: 'edit',
          }),
        }),
      );
    });

    it('auditJob approve sets auditStatus=1', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, auditStatus: 0 });
      prisma.job.update.mockResolvedValue({ id: 1, auditStatus: 1 });

      await service.auditJob(99, 1, { action: 'approve' } as any);

      expect(prisma.job.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { auditStatus: 1, rejectReason: null },
      });
    });

    it('auditJob reject requires reason', async () => {
      await expect(
        service.auditJob(99, 1, { action: 'reject' } as any),
      ).rejects.toThrow('Rejection reason is required');
    });
  });

  describe('ad banner admin', () => {
    it('getAdBanners returns banners ordered by sortOrder', async () => {
      prisma.adBanner.findMany.mockResolvedValue([]);
      await service.getAdBanners();
      expect(prisma.adBanner.findMany).toHaveBeenCalledWith({ orderBy: { sortOrder: 'asc' } });
    });

    it('createAdBanner writes an audit log', async () => {
      prisma.adBanner.create.mockResolvedValue({ id: 1 });
      await service.createAdBanner(99, { imageUrl: 'x' });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ targetType: 'ad_banner', action: 'create' }),
        }),
      );
    });
  });
});
