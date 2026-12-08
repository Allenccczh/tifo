import { globalValidationPipe } from '../../../common/pipes/validation.pipe';
import { PlayerFilterDto } from './player-filter.dto';

describe('player region query validation', () => {
  const transform = (query: unknown) => globalValidationPipe.transform(query, { type: 'query', metatype: PlayerFilterDto });

  it('accepts both region groups together with independent nationwide selections', async () => {
    const regions = [{ province: '浙江省', city: '杭州市' }];
    const dto = await transform({ hukouRegions: JSON.stringify(regions), residenceRegions: '[]' });
    expect(dto.hukouRegions).toEqual(regions);
    expect(dto.residenceRegions).toEqual([]);
  });

  it('accepts mixed province/city selections and explicit nationwide', async () => {
    const regions = [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }];
    expect((await transform({ regions: JSON.stringify(regions) })).regions).toEqual(regions);
    expect((await transform({ regions: '[]' })).regions).toEqual([]);
    expect((await transform({ province: '广东省', city: '深圳市' })).regions).toBeUndefined();
  });

  it.each(['not-json', 'null', '{}', '[null]', '[1]', '[{"city":"杭州市"}]', '[{"province":1}]', '[{"province":""}]', '[{"province":"广东省","city":2}]', '[{"province":"广东省","city":""}]', '[{"province":"广东省","district":"南山区"}]'])('rejects malformed regions: %s', async regions => {
    for (const field of ['regions', 'hukouRegions', 'residenceRegions']) {
      await expect(transform({ [field]: regions })).rejects.toThrow();
    }
  });
});
