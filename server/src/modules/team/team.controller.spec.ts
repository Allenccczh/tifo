import 'reflect-metadata';
import { TeamController } from './team.controller';
import { TeamService } from './team.service';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';

describe('TeamController guest access', () => {
  let controller: TeamController;
  let service: jest.Mocked<Pick<TeamService, 'findAll' | 'findOne' | 'saveMyProfile' | 'submitForReview' | 'cancelReview'>>;

  beforeEach(() => {
    service = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      saveMyProfile: jest.fn(),
      submitForReview: jest.fn(),
      cancelReview: jest.fn(),
    };

    controller = new TeamController(service as unknown as TeamService);
  });

  it('marks list and detail routes as public', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, TeamController.prototype.findAll)).toBe(true);
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, TeamController.prototype.findOne)).toBe(true);
  });

  it('passes undefined userId to detail service for anonymous access', () => {
    controller.findOne(21, undefined);

    expect(service.findOne).toHaveBeenCalledWith(21, undefined);
  });

  it('passes authenticated userId through to detail service', () => {
    controller.findOne(21, { id: 55 });

    expect(service.findOne).toHaveBeenCalledWith(21, 55);
  });

  it('keeps save and review actions protected and scoped to the authenticated owner', () => {
    for (const name of ['saveMyProfile', 'submitForReview', 'cancelReview'] as const) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, TeamController.prototype[name])).not.toBe(true);
    }
    controller.saveMyProfile({ id: 34 }, { teamName: '测试球队' });
    expect(service.saveMyProfile).toHaveBeenCalledWith(34, { teamName: '测试球队' });
    controller.submitForReview({ id: 34 });
    expect(service.submitForReview).toHaveBeenCalledWith(34);
    controller.cancelReview({ id: 34 });
    expect(service.cancelReview).toHaveBeenCalledWith(34);
  });
});
