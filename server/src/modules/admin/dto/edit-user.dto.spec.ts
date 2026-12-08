import 'reflect-metadata';
import { validate } from 'class-validator';
import { EditUserDto } from './edit-user.dto';

describe('EditUserDto', () => {
  it.each([true, false, undefined])('accepts active state %s', async (isActive) => {
    expect(await validate(Object.assign(new EditUserDto(), { isActive }))).toEqual([]);
  });

  it.each(['true', 'false', 1, 0])('rejects non-boolean active state %s', async (isActive) => {
    expect(await validate(Object.assign(new EditUserDto(), { isActive }))).toEqual([
      expect.objectContaining({ property: 'isActive' }),
    ]);
  });
});
