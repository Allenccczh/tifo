import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const prisma = {
    user: { findUnique: jest.fn() },
  };
  const config = {
    getOrThrow: jest.fn().mockReturnValue('a'.repeat(32)),
  } as unknown as ConfigService;
  const strategy = new JwtStrategy(prisma as unknown as PrismaService, config);

  beforeEach(() => jest.clearAllMocks());

  it('reads the JWT secret from config with no fallback', () => {
    const spy = jest.fn().mockReturnValue('b'.repeat(32));
    new JwtStrategy(prisma as unknown as PrismaService, {
      getOrThrow: spy,
    } as unknown as ConfigService);

    expect(spy).toHaveBeenCalledWith('JWT_SECRET');
  });

  it('fails to construct when the JWT secret is unavailable', () => {
    const throwing = {
      getOrThrow: jest.fn(() => {
        throw new Error('JWT_SECRET is required');
      }),
    } as unknown as ConfigService;

    expect(
      () => new JwtStrategy(prisma as unknown as PrismaService, throwing),
    ).toThrow('JWT_SECRET is required');
  });

  it('returns the token identity for an active user', async () => {
    prisma.user.findUnique.mockResolvedValue({ isActive: true });

    await expect(
      strategy.validate({
        sub: 7,
        roles: ['player'],
        activeRole: 'player',
      }),
    ).resolves.toEqual({
      id: 7,
      roles: ['player'],
      activeRole: 'player',
      userType: 1,
    });
  });

  it.each([null, { isActive: false }])(
    'rejects missing or inactive users',
    async (user) => {
      prisma.user.findUnique.mockResolvedValue(user);

      await expect(strategy.validate({ sub: 17 })).rejects.toThrow(
        UnauthorizedException,
      );
    },
  );
});
