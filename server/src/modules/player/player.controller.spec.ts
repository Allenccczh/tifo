import 'reflect-metadata';
import { PlayerController } from './player.controller';
import { PlayerService } from './player.service';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';

describe('PlayerController guest access', () => {
  let controller: PlayerController;
  let service: jest.Mocked<Pick<PlayerService, 'findAll' | 'findOne'>>;

  beforeEach(() => {
    service = {
      findAll: jest.fn(),
      findOne: jest.fn(),
    };

    controller = new PlayerController(service as unknown as PlayerService, {} as any);
  });

  it('marks list and detail routes as public', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PlayerController.prototype.findAll)).toBe(true);
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PlayerController.prototype.findOne)).toBe(true);
  });

  it('passes undefined userId to detail service for anonymous access', () => {
    controller.findOne(12, undefined);

    expect(service.findOne).toHaveBeenCalledWith(12, undefined);
  });

  it('passes authenticated userId through to detail service', () => {
    controller.findOne(12, { id: 34 });

    expect(service.findOne).toHaveBeenCalledWith(12, 34);
  });
});
