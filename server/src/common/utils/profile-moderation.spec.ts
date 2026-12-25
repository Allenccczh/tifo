jest.mock('./profile-score', () => ({ refreshProfileScore: jest.fn(), lockProfileForScore: jest.fn() }));
import { PlayerService } from '../../modules/player/player.service';
import { TeamService } from '../../modules/team/team.service';

function fixture(auditStatus: number, concurrentTakedown = false) {
  const row = {
    id: 11, userId: 7, auditStatus, takedownReviewPending: false, updatedAt: new Date(0),
    rejectReason: '下架原因', realName: '测试', idNumber: '',
    identityVerifiedAt: null, birthDate: new Date('2000-01-01'), hukouProvince: '北京',
    matchTypes: ['11人制'], positions: [{ id: 1 }],
  };
  const matches = (where: any) => {
    if (typeof where.auditStatus === 'number' && where.auditStatus !== row.auditStatus) return false;
    if (where.auditStatus?.not === row.auditStatus) return false;
    if (where.auditStatus?.in && !where.auditStatus.in.includes(row.auditStatus)) return false;
    if (where.takedownReviewPending !== undefined && where.takedownReviewPending !== row.takedownReviewPending) return false;
    return !where.updatedAt || where.updatedAt.getTime() === row.updatedAt.getTime();
  };
  const delegate = {
    findUnique: jest.fn(async () => ({ ...row })),
    update: jest.fn(async ({ where, data }) => {
      if (concurrentTakedown) row.auditStatus = 3;
      if (!matches(where)) throw { code: 'P2025' };
      Object.assign(row, data);
      row.updatedAt = new Date(row.updatedAt.getTime() + 1);
      return { ...row };
    }),
    updateMany: jest.fn(async ({ where, data }) => {
      if (concurrentTakedown && (data.auditStatus === undefined || where.updatedAt)) row.auditStatus = 3;
      if (!matches(where)) return { count: 0 };
      Object.assign(row, data);
      row.updatedAt = new Date(row.updatedAt.getTime() + 1);
      return { count: 1 };
    }),
  };
  const tx = {
    playerProfile: delegate, teamProfile: delegate,
    playerPositionRelation: { deleteMany: jest.fn() },
    playerTacticalRoleRelation: { deleteMany: jest.fn() },
    playerCareer: { deleteMany: jest.fn() }, playerDraft: { deleteMany: jest.fn() },
    profileReview: { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
  };
  const prisma = { ...tx, $transaction: jest.fn((callback) => callback(tx)) };
  const safe = { assertTextSafe: jest.fn() };
  return {
    row, delegate,
    player: new PlayerService(prisma as never, {} as never, safe as never),
    team: new TeamService(prisma as never, safe as never),
  };
}

describe('taken-down profiles stay hidden', () => {
  it('hides edits to an approved team even if the separate submit request never arrives', async () => {
    const { team } = fixture(1);
    await expect(team.saveMyProfile(7, { teamName: 'updated' })).resolves.toMatchObject({ auditStatus: 0 });
    await expect(team.findOne(11)).rejects.toThrow('Profile not accessible');
  });

  it.each([0, 2, 3])('save-only team writes preserve moderation state %i', async (status) => {
    const { row, team } = fixture(status);
    const result = await team.saveMyProfile(7, { teamName: 'updated' });
    expect(row.auditStatus).toBe(status);
    expect(row.takedownReviewPending).toBe(false);
    expect(row.rejectReason).toBe('下架原因');
    expect(result.auditStatus).toBe(status === 3 ? 2 : status);
  });

  it('explicitly submits and cancels hidden team review without exposing it publicly', async () => {
    const { row, team } = fixture(3);
    Object.assign(row, { teamName: '测试球队' });
    await team.submitForReview(7);
    expect(row.auditStatus).toBe(3);
    expect(row.takedownReviewPending).toBe(true);
    await expect(team.findMyProfile(7)).resolves.toMatchObject({ auditStatus: 0 });
    await team.cancelReview(7);
    expect(row.auditStatus).toBe(3);
    expect(row.takedownReviewPending).toBe(false);
    await expect(team.findMyProfile(7)).resolves.toMatchObject({ auditStatus: 2, rejectReason: '下架原因' });
  });

  it('ordinary team cancellation clears the reason and allows explicit resubmission', async () => {
    const { row, team } = fixture(0);
    Object.assign(row, { teamName: '测试球队' });
    await team.cancelReview(7);
    expect(row.auditStatus).toBe(2);
    expect(row.rejectReason).toBeNull();
    await team.submitForReview(7);
    expect(row.auditStatus).toBe(0);
  });

  it('does not allow cancelling an approved team', async () => {
    const { team, row } = fixture(1);
    await expect(team.cancelReview(7)).rejects.toThrow('已认证的资料不能取消');
    expect(row.auditStatus).toBe(1);
  });

  it('rejects explicit submission with a blank team name', async () => {
    const { team, row } = fixture(2);
    Object.assign(row, { teamName: '   ' });
    await expect(team.submitForReview(7)).rejects.toThrow('球队名称');
    expect(row.auditStatus).toBe(2);
  });

  it('team updates submit hidden profiles without restoring visibility or losing the reason', async () => {
    const { row, team } = fixture(3);
    const result = await team.updateMyProfile(7, { teamName: 'updated' });
    expect(result?.auditStatus).toBe(0);
    expect(result).not.toHaveProperty('takedownReviewPending');
    expect(row.auditStatus).toBe(3);
    expect(row.takedownReviewPending).toBe(true);
    expect(row.rejectReason).toBe('下架原因');
  });

  it('does not overwrite a concurrent team takedown', async () => {
    const { row, team } = fixture(0, true);
    await expect(team.updateMyProfile(7, { teamName: 'updated' })).rejects.toThrow('资料状态已更新');
    expect(row.auditStatus).toBe(3);
    expect(row.takedownReviewPending).toBe(false);
  });

  it.each([false, true])('full player updates preserve takedown and reason, concurrent=%s', async (concurrent) => {
    const { row, player } = fixture(concurrent ? 0 : 3, concurrent);
    await player.updateMyProfile(7, { birthDate: '2000-01-01', positionIds: [] } as never);
    expect(row.auditStatus).toBe(3);
    expect(row.rejectReason).toBe('下架原因');
  });

  it('partial player updates preserve takedown and reason', async () => {
    const { row, player } = fixture(3);
    await player.patchMyProfile(7, { height: 180 });
    expect(row.auditStatus).toBe(3);
    expect(row.rejectReason).toBe('下架原因');
  });

  it('shows a rejection, then pending after resubmission, and rejection again after cancellation while staying hidden', async () => {
    const { player, row } = fixture(3);
    await expect(player.findMyProfile(7)).resolves.toMatchObject({ auditStatus: 2, rejectReason: '下架原因' });
    await player.submitForReview(7);
    await expect(player.findMyProfile(7)).resolves.toMatchObject({ auditStatus: 0 });
    expect(row.auditStatus).toBe(3);
    expect(row.takedownReviewPending).toBe(true);
    await player.cancelReview(7);
    await expect(player.findMyProfile(7)).resolves.toMatchObject({ auditStatus: 2, rejectReason: '下架原因' });
    expect(row.auditStatus).toBe(3);
    expect(row.takedownReviewPending).toBe(false);
  });

  it('does not clear a takedown made between validation and submission', async () => {
    const { row, player, delegate } = fixture(0);
    const read = delegate.findUnique.getMockImplementation()!;
    delegate.findUnique.mockImplementation(async () => {
      const profile = await read();
      row.auditStatus = 3;
      return profile;
    });
    await expect(player.submitForReview(7)).rejects.toThrow('资料状态已更新');
    expect(row.auditStatus).toBe(3);
    expect(row.rejectReason).toBe('下架原因');
  });
});
