import 'reflect-metadata';
import { validate } from 'class-validator';
import { SetRoleVerificationDto } from './set-role-verification.dto';
import { globalValidationPipe } from '../../../common/pipes/validation.pipe';

describe('SetRoleVerificationDto', () => {
  it.each([true, false])('accepts boolean value %s', async (isVerified) => {
    expect(await validate(Object.assign(new SetRoleVerificationDto(), { isVerified }))).toEqual([]);
  });

  it.each(['true', 'false', 1, 0, undefined])('rejects invalid value %s', async (isVerified) => {
    expect(await validate(Object.assign(new SetRoleVerificationDto(), { isVerified }))).toEqual([
      expect.objectContaining({ property: 'isVerified' }),
    ]);
  });

  it.each(['true', 'false', 1, 0])('rejects implicit conversion of %s', async (isVerified) => {
    await expect(globalValidationPipe.transform(
      { isVerified },
      { type: 'body', metatype: SetRoleVerificationDto },
    )).rejects.toThrow();
  });
});
