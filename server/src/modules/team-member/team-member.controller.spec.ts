import { Test } from '@nestjs/testing';
import { TeamMemberController } from './team-member.controller';
import { TeamMemberService } from './team-member.service';

describe('TeamMemberController', () => {
  let controller: TeamMemberController;
  const service = {
    invite: jest.fn(),
    respond: jest.fn(),
    leave: jest.fn(),
    removeMember: jest.fn(),
    listMyInvitations: jest.fn(),
    listTeamsForPlayer: jest.fn(),
    listMembersForTeam: jest.fn(),
    listMySentRequests: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [TeamMemberController],
      providers: [{ provide: TeamMemberService, useValue: service }],
    }).compile();
    controller = mod.get(TeamMemberController);
  });

  it('invite delegates to service.invite', async () => {
    const dto = { teamId: 3, playerId: 7 } as any;
    await controller.invite({ id: 42 } as any, dto);
    expect(service.invite).toHaveBeenCalledWith(42, dto);
  });

  it('respond delegates to service.respond', async () => {
    const dto = { action: 'accept' } as any;
    await controller.respond({ id: 99 } as any, 1, dto);
    expect(service.respond).toHaveBeenCalledWith(99, 1, dto);
  });

  it('leave delegates to service.leave', async () => {
    await controller.leave({ id: 42 } as any, 1);
    expect(service.leave).toHaveBeenCalledWith(42, 1);
  });

  it('remove delegates to service.removeMember', async () => {
    await controller.remove({ id: 42 } as any, 1);
    expect(service.removeMember).toHaveBeenCalledWith(42, 1);
  });

  it('invitationsMine delegates to service.listMyInvitations', async () => {
    await controller.invitationsMine({ id: 42 } as any);
    expect(service.listMyInvitations).toHaveBeenCalledWith(42);
  });

  it('byPlayer delegates to service.listTeamsForPlayer', async () => {
    await controller.byPlayer(7);
    expect(service.listTeamsForPlayer).toHaveBeenCalledWith(7, undefined);
  });

  it('byTeam delegates to service.listMembersForTeam', async () => {
    await controller.byTeam(3, { id: 42 });
    expect(service.listMembersForTeam).toHaveBeenCalledWith(3, 42);
  });

  it('joinRequestsSent delegates to service.listMySentRequests', async () => {
    await controller.joinRequestsSent({ id: 42 } as any);
    expect(service.listMySentRequests).toHaveBeenCalledWith(42);
  });
});
