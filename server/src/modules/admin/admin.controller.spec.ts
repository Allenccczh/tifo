import 'reflect-metadata';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

describe('AdminController', () => {
  let controller: AdminController;
  let service: Record<string, jest.Mock>;

  beforeEach(() => {
    service = {
      getPlayers: jest.fn(),
      getTeams: jest.fn(),
      getPlayerDetail: jest.fn(),
      getTeamDetail: jest.fn(),
      editPlayer: jest.fn(),
      editTeam: jest.fn(),
      auditPlayer: jest.fn(),
      auditTeam: jest.fn(),
      restoreFiles: jest.fn(),
      getDashboardStats: jest.fn(),
      getUsers: jest.fn(),
      getUserDetail: jest.fn(),
      editUser: jest.fn(),
      getFiles: jest.fn(),
      getAuditLogs: jest.fn(),
      createMatch: jest.fn(),
      editMatch: jest.fn(),
      deleteMatch: jest.fn(),
      createDictEntry: jest.fn(),
      editDictEntry: jest.fn(),
      deleteDictEntry: jest.fn(),
      listCustomCompetitions: jest.fn(),
      editCustomCompetition: jest.fn(),
      mergeCustomCompetition: jest.fn(),
      promoteCustomCompetition: jest.fn(),
    };
    controller = new AdminController(service as unknown as AdminService);
  });

  it('getDashboardStats delegates to service', async () => {
    const stats = { totalUsers: 10, totalPlayers: 5, totalTeams: 3, pendingPlayerAudits: 2, pendingTeamAudits: 1, todayNewUsers: 1 };
    service.getDashboardStats.mockResolvedValue(stats);
    expect(await controller.getDashboardStats()).toEqual(stats);
  });

  it('getUsers delegates with dto', async () => {
    const result = { items: [], total: 0, page: 1, pageSize: 20 };
    service.getUsers.mockResolvedValue(result);
    const dto = { page: 1, pageSize: 10, phone: '138' };
    expect(await controller.getUsers(dto)).toEqual(result);
    expect(service.getUsers).toHaveBeenCalledWith(dto);
  });

  it('getUserDetail delegates with id', async () => {
    const user = { id: 5, phone: '13800000001' };
    service.getUserDetail.mockResolvedValue(user);
    expect(await controller.getUserDetail(5)).toEqual(user);
    expect(service.getUserDetail).toHaveBeenCalledWith(5);
  });

  it('editUser delegates with operatorId, id, dto', async () => {
    const updated = { id: 5, nickname: 'New' };
    service.editUser.mockResolvedValue(updated);
    const dto = { nickname: 'New' };
    expect(await controller.editUser({ id: 1 }, 5, dto)).toEqual(updated);
    expect(service.editUser).toHaveBeenCalledWith(1, 5, dto);
  });

  it('getPlayers delegates to service', async () => {
    const result = { items: [], total: 0, page: 1, pageSize: 20 };
    service.getPlayers.mockResolvedValue(result);
    expect(await controller.getPlayers({ page: 1 })).toEqual(result);
  });

  it('auditPlayer delegates to service', async () => {
    service.auditPlayer.mockResolvedValue({});
    const dto = { action: 'approve' as const };
    await controller.auditPlayer({ id: 1 }, 5, dto);
    expect(service.auditPlayer).toHaveBeenCalledWith(1, 5, dto);
  });

  it('getFiles delegates to service', async () => {
    const result = { items: [], total: 0, page: 1, pageSize: 20 };
    service.getFiles.mockResolvedValue(result);
    expect(await controller.getFiles({ page: 1 })).toEqual(result);
  });

  it('getAuditLogs delegates to service', async () => {
    const result = { items: [], total: 0, page: 1, pageSize: 20 };
    service.getAuditLogs.mockResolvedValue(result);
    expect(await controller.getAuditLogs({ page: 1 })).toEqual(result);
  });

  it('createMatch delegates to service', async () => {
    const data = { homeTeam: 'A', awayTeam: 'B' };
    service.createMatch!.mockResolvedValue({ id: 1, ...data });
    expect(await controller.createMatch(data)).toEqual({ id: 1, ...data });
  });

  it('editMatch delegates with operatorId, id, data', async () => {
    service.editMatch!.mockResolvedValue({ id: 1 });
    await controller.editMatch({ id: 1 }, 1, { homeTeam: 'C' });
    expect(service.editMatch).toHaveBeenCalledWith(1, 1, { homeTeam: 'C' });
  });

  it('deleteMatch delegates with operatorId and id', async () => {
    service.deleteMatch!.mockResolvedValue({ success: true });
    await controller.deleteMatch({ id: 1 }, 5);
    expect(service.deleteMatch).toHaveBeenCalledWith(1, 5);
  });

  it('createDictEntry delegates with type and data', async () => {
    service.createDictEntry!.mockResolvedValue({ id: 1, name: 'GK' });
    await controller.createDictEntry('positions', { name: 'GK' });
    expect(service.createDictEntry).toHaveBeenCalledWith('positions', { name: 'GK' });
  });

  it('editDictEntry delegates with type, id, data', async () => {
    service.editDictEntry!.mockResolvedValue({ id: 1, name: 'CB' });
    await controller.editDictEntry('positions', 1, { name: 'CB' });
    expect(service.editDictEntry).toHaveBeenCalledWith('positions', 1, { name: 'CB' });
  });

  it('deleteDictEntry delegates with type and id', async () => {
    service.deleteDictEntry!.mockResolvedValue({ success: true });
    await controller.deleteDictEntry('positions', 1);
    expect(service.deleteDictEntry).toHaveBeenCalledWith('positions', 1);
  });

  it('listCustomCompetitions delegates to service', async () => {
    service.listCustomCompetitions!.mockResolvedValue([]);
    expect(await controller.listCustomCompetitions()).toEqual([]);
  });

  it('editCustomCompetition delegates with operatorId and dto', async () => {
    service.editCustomCompetition!.mockResolvedValue({ updated: 1 });
    const dto = { source: '中冠', value: '中冠联赛' };
    await controller.editCustomCompetition({ id: 1 }, dto);
    expect(service.editCustomCompetition).toHaveBeenCalledWith(1, dto);
  });

  it('mergeCustomCompetition delegates with operatorId and dto', async () => {
    service.mergeCustomCompetition!.mockResolvedValue({ merged: 2, competitionId: 5 });
    const dto = { source: '中冠', competitionId: 5 };
    await controller.mergeCustomCompetition({ id: 1 }, dto);
    expect(service.mergeCustomCompetition).toHaveBeenCalledWith(1, dto);
  });

  it('promoteCustomCompetition delegates with operatorId and dto', async () => {
    service.promoteCustomCompetition!.mockResolvedValue({ merged: 1 });
    const dto = { source: '中冠', type: 'league', level: 'national' };
    await controller.promoteCustomCompetition({ id: 1 }, dto);
    expect(service.promoteCustomCompetition).toHaveBeenCalledWith(1, dto);
  });
});
