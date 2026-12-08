import { Test } from '@nestjs/testing';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './application.service';

describe('ApplicationController', () => {
  let controller: ApplicationController;
  const svc = {
    create: jest.fn(),
    listMine: jest.fn(),
    listByJob: jest.fn(),
    withdraw: jest.fn(),
    decide: jest.fn(),
    unreadCount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [ApplicationController],
      providers: [{ provide: ApplicationService, useValue: svc }],
    }).compile();
    controller = mod.get(ApplicationController);
  });

  it('forwards create with user id + body', async () => {
    svc.create.mockResolvedValue({ id: 1 });
    await controller.create({ id: 42 } as any, { teamId: 3, resumeType: 'profile_link' } as any);
    expect(svc.create).toHaveBeenCalledWith(42, { teamId: 3, resumeType: 'profile_link' }, undefined);
  });

  it('listMine forwards user id', async () => {
    svc.listMine.mockResolvedValue({ items: [], total: 0 });
    await controller.listMine({ id: 42 } as any);
    expect(svc.listMine).toHaveBeenCalledWith(42);
  });

  it('listByJob forwards user id + jobId', async () => {
    svc.listByJob.mockResolvedValue({ items: [], total: 0 });
    await controller.listByJob({ id: 42 } as any, 5);
    expect(svc.listByJob).toHaveBeenCalledWith(42, 5, undefined);
  });

  it('withdraw forwards user id + application id', async () => {
    svc.withdraw.mockResolvedValue({ id: 9 });
    await controller.withdraw({ id: 42 } as any, 9);
    expect(svc.withdraw).toHaveBeenCalledWith(42, 9);
  });

  it('decide forwards user id + application id + dto', async () => {
    svc.decide.mockResolvedValue({ id: 9, status: 'accepted' });
    await controller.decide({ id: 42 } as any, 9, { action: 'accept' } as any);
    expect(svc.decide).toHaveBeenCalledWith(42, 9, { action: 'accept' }, undefined);
  });

  it('unreadCount forwards user id', async () => {
    svc.unreadCount.mockResolvedValue({ count: 2 });
    await controller.unreadCount({ id: 42 } as any);
    expect(svc.unreadCount).toHaveBeenCalledWith(42);
  });
});
