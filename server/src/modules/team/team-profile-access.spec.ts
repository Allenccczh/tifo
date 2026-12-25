import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { JwtAuthGuard } from '../../common/guards/jwt.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { TeamController } from './team.controller';
import { TeamService } from './team.service';
import { PlayerController } from '../player/player.controller';
import { PlayerService } from '../player/player.service';
import { PlayerIdentityVerificationService } from '../player/player-identity-verification.service';

describe.each(['teams', 'players'])('%s profile optional authentication', (domain) => {
  const secret = 'team-profile-access-test-secret-only';
  const jwt = new JwtService({ secret });
  const profile = { id: 9, userId: 31, teamName: 'Test Team', auditStatus: 0, competitions: [] };
  const prisma = {
    user: { findUnique: jest.fn() },
    teamProfile: { findUnique: jest.fn() },
    playerProfile: { findUnique: jest.fn() },
  };
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [TeamController, PlayerController],
      providers: [
        JwtStrategy,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { getOrThrow: () => secret } },
        { provide: TeamService, useValue: new TeamService(prisma as never, {} as never) },
        { provide: PlayerService, useValue: new PlayerService(prisma as never, {} as never, {} as never) },
        { provide: PlayerIdentityVerificationService, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    profile.auditStatus = 0;
    prisma.user.findUnique.mockResolvedValue({ isActive: true });
    prisma.teamProfile.findUnique.mockResolvedValue(profile);
    prisma.playerProfile.findUnique.mockResolvedValue(profile);
  });

  afterAll(async () => { await app.close(); });

  const read = (token?: string) => {
    const call = request(app.getHttpServer()).get(`/${domain}/9`);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  it.each([0, 2, 3])('lets the authenticated owner read its own profile with audit status %i', async (status) => {
    profile.auditStatus = status;
    const response = await read(jwt.sign({ sub: 31, userType: 2 })).expect(200);
    expect(response.body.id).toBe(9);
    expect(response.body.auditStatus).toBe(status === 3 ? 2 : status);
    expect(response.body).not.toHaveProperty('takedownReviewPending');
  });

  it('allows approved profiles to remain anonymous', async () => {
    profile.auditStatus = 1;
    await read().expect(200);
  });

  it.each([0, 2])('requires approval only for public team reads at status %i', async (status) => {
    profile.auditStatus = status;
    const expected = domain === 'teams' ? 403 : 200;
    await read().expect(expected);
    await read(jwt.sign({ sub: 12, userType: 1 })).expect(expected);
  });

  it('does not expose a taken-down profile to anonymous viewers', async () => {
    profile.auditStatus = 3;
    await read().expect(403);
  });

  it('does not expose a taken-down profile to another authenticated account', async () => {
    profile.auditStatus = 3;
    await read(jwt.sign({ sub: 12, userType: 1 })).expect(403);
  });

  it.each(['forged', 'expired', 'inactive'])('does not grant owner access with a %s identity', async (kind) => {
    profile.auditStatus = 3;
    let token = jwt.sign({ sub: 31, userType: 2 });
    if (kind === 'forged') token = new JwtService({ secret: 'different-test-secret' }).sign({ sub: 31 });
    if (kind === 'expired') token = jwt.sign({ sub: 31 }, { expiresIn: -1 });
    if (kind === 'inactive') prisma.user.findUnique.mockResolvedValue({ isActive: false });
    await read(token).expect(403);
  });

  it('treats an invalid bearer token as anonymous for an approved public profile', async () => {
    profile.auditStatus = 1;
    await read('invalid.jwt.token').expect(200);
  });

  it('keeps the private profile endpoint protected', async () => {
    await request(app.getHttpServer()).get(`/${domain}/me`).expect(401);
    await request(app.getHttpServer()).get(`/${domain}/me`).set('Authorization', 'Bearer invalid.jwt.token').expect(401);
  });
});
