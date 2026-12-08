import { Test } from '@nestjs/testing';
import { JobController } from './job.controller';
import { JobService } from './job.service';

describe('JobController', () => {
  let controller: JobController;
  const svc = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    close: jest.fn(),
    remove: jest.fn(),
    listByTeam: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [JobController],
      providers: [{ provide: JobService, useValue: svc }],
    }).compile();
    controller = mod.get(JobController);
  });

  it('delegates findAll to service', async () => {
    svc.findAll.mockResolvedValue({ items: [], total: 0 });
    await controller.findAll({ page: 1 } as any);
    expect(svc.findAll).toHaveBeenCalledWith({ page: 1 }, false);
  });

  it('delegates findOne to service', async () => {
    svc.findOne.mockResolvedValue({ id: 1 });
    await controller.findOne(1);
    expect(svc.findOne).toHaveBeenCalledWith(1, false, false);
  });

  it('forwards create with current user id', async () => {
    svc.create.mockResolvedValue({ id: 1 });
    await controller.create({ id: 42 } as any, { title: 't' } as any);
    expect(svc.create).toHaveBeenCalledWith(42, { title: 't' }, undefined);
  });

  it('forwards close with user id + job id', async () => {
    svc.close.mockResolvedValue({ id: 1 });
    await controller.close({ id: 42 } as any, 1);
    expect(svc.close).toHaveBeenCalledWith(42, 1, undefined);
  });

  it('forwards remove with user id + job id', async () => {
    svc.remove.mockResolvedValue({ id: 1 });
    await controller.remove({ id: 42 } as any, 1);
    expect(svc.remove).toHaveBeenCalledWith(42, 1, undefined);
  });

  it('forwards update with user id + job id + body', async () => {
    svc.update.mockResolvedValue({ id: 1 });
    await controller.update({ id: 42 } as any, 1, { title: 'new' } as any);
    expect(svc.update).toHaveBeenCalledWith(42, 1, { title: 'new' }, undefined);
  });

  it('listMine delegates to listByTeam with current user id', async () => {
    svc.listByTeam.mockResolvedValue({ items: [], total: 0 });
    await controller.listMine({ id: 42 } as any);
    expect(svc.listByTeam).toHaveBeenCalledWith(42, undefined);
  });
});
