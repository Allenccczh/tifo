import { Test } from '@nestjs/testing';
import { ProfileViewController } from './profile-view.controller';
import { ProfileViewService } from './profile-view.service';

describe('ProfileViewController', () => {
  let controller: ProfileViewController;
  const service = {
    record: jest.fn(),
    listMine: jest.fn(),
    unreadCount: jest.fn(),
    clearMine: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [ProfileViewController],
      providers: [{ provide: ProfileViewService, useValue: service }],
    }).compile();
    controller = mod.get(ProfileViewController);
  });

  it('delegates record to service', async () => {
    service.record.mockResolvedValue({ ok: true });
    const dto = { targetId: 3, targetType: 'team' as const };

    const result = await controller.record({ id: 42, activeRole: 'player' }, dto);

    expect(service.record).toHaveBeenCalledWith(42, dto, 'player');
    expect(result).toEqual({ ok: true });
  });

  it('delegates listMine to service', async () => {
    service.listMine.mockResolvedValue({ target: 'player', items: [], total: 0 });

    const result = await controller.listMine({ id: 42, activeRole: 'player' });

    expect(service.listMine).toHaveBeenCalledWith(42, 'player');
    expect(result).toEqual({ target: 'player', items: [], total: 0 });
  });

  it.each(['player', 'team'] as const)('scopes list, unread and clear to the %s session', async (activeRole) => {
    const user = { id: 42, activeRole };
    await controller.listMine(user);
    await controller.unreadCount(user);
    await controller.clearMine(user);
    expect(service.listMine).toHaveBeenCalledWith(42, activeRole);
    expect(service.unreadCount).toHaveBeenCalledWith(42, activeRole);
    expect(service.clearMine).toHaveBeenCalledWith(42, activeRole);
  });
});
