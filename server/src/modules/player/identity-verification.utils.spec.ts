import {
  isValidChineseIdNumber,
  maskIdNumber,
  normalizeIdNumber,
} from './identity-verification.utils';

describe('identity verification utilities', () => {
  it('normalizes and validates an 18-digit mainland ID number', () => {
    expect(normalizeIdNumber(' 11010519491231002x ')).toBe('11010519491231002X');
    expect(isValidChineseIdNumber('11010519491231002X')).toBe(true);
  });

  it('rejects an invalid checksum', () => {
    expect(isValidChineseIdNumber('110105194912310021')).toBe(false);
  });

  it('masks all but the first three and last four characters', () => {
    expect(maskIdNumber('11010519491231002X')).toBe('110***********002X');
  });
});
