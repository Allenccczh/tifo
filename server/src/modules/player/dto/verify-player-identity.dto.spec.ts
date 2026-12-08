import { validate } from 'class-validator';
import { VerifyPlayerIdentityDto } from './verify-player-identity.dto';

const makeDto = (overrides: Partial<VerifyPlayerIdentityDto> = {}) =>
  Object.assign(new VerifyPlayerIdentityDto(), {
    realName: '张三',
    idNumber: '11010519491231002X',
    consent: true,
    ...overrides,
  });

describe('VerifyPlayerIdentityDto', () => {
  it('accepts a complete consented request', async () => {
    expect(await validate(makeDto())).toEqual([]);
  });

  it('requires explicit consent', async () => {
    expect(await validate(makeDto({ consent: false as true })))
      .toEqual(expect.arrayContaining([expect.objectContaining({ property: 'consent' })]));
  });

  it('rejects malformed ID numbers', async () => {
    expect(await validate(makeDto({ idNumber: '123' })))
      .toEqual(expect.arrayContaining([expect.objectContaining({ property: 'idNumber' })]));
  });
});
