import { Test } from '@nestjs/testing';
import { MatchController } from './match.controller';
import { MatchService } from './match.service';

describe('MatchController', () => {
  let controller: MatchController;
  const svc = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByTeamName: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [MatchController],
      providers: [{ provide: MatchService, useValue: svc }],
    }).compile();
    controller = mod.get(MatchController);
  });

  it('delegates findByTeamName to service', async () => {
    svc.findByTeamName.mockResolvedValue({ items: [], total: 0 });
    await controller.findByTeamName('Foo');
    expect(svc.findByTeamName).toHaveBeenCalledWith('Foo');
  });
});
