import { Test } from '@nestjs/testing';
import { AdBannerController } from './ad-banner.controller';
import { AdBannerService } from './ad-banner.service';

describe('AdBannerController', () => {
  let controller: AdBannerController;
  const service = {
    listActive: jest.fn(),
    recordClick: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [AdBannerController],
      providers: [{ provide: AdBannerService, useValue: service }],
    }).compile();
    controller = mod.get(AdBannerController);
  });

  it('delegates listActive to service', async () => {
    service.listActive.mockResolvedValue({ items: [], total: 0 });

    const result = await controller.listActive();

    expect(service.listActive).toHaveBeenCalledWith();
    expect(result).toEqual({ items: [], total: 0 });
  });

  it('delegates recordClick to service', async () => {
    service.recordClick.mockResolvedValue({ ok: true });

    const result = await controller.recordClick(5);

    expect(service.recordClick).toHaveBeenCalledWith(5);
    expect(result).toEqual({ ok: true });
  });
});
