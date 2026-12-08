import { playerResidenceData } from './player-residence';

describe('player residence compatibility', () => {
  it('preserves unchanged legacy text and existing structured fields', () => {
    expect(playerResidenceData({ residenceLocation: '深圳' }, { residenceLocation: '深圳' })).toEqual({});
    expect(playerResidenceData({})).toEqual({});
  });
  it('invalidates structured fields when an old client changes the address', () => {
    expect(playerResidenceData({ residenceLocation: '广州' }, { residenceLocation: '深圳' })).toEqual({ residenceProvince: null, residenceCity: null, residenceLocation: '广州' });
  });
  it('rejects city-only updates', () => {
    expect(() => playerResidenceData({ residenceCity: '杭州市' })).toThrow();
  });
  it('generates the display text and supports clearing', () => {
    expect(playerResidenceData({ residenceProvince: '广东省', residenceCity: '深圳市' })).toEqual({ residenceProvince: '广东省', residenceCity: '深圳市', residenceLocation: '广东省 深圳市' });
    expect(playerResidenceData({ residenceProvince: '' })).toEqual({ residenceProvince: null, residenceCity: null, residenceLocation: '' });
    expect(playerResidenceData({ residenceProvince: '上海市', residenceCity: '上海市' }).residenceLocation).toBe('上海市');
  });
});
