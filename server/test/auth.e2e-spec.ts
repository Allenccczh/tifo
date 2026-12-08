import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-utils';
import { getTestToken } from './auth-helper';
import { AuthService } from '../src/modules/auth/auth.service';
import { WechatService } from '../src/modules/auth/wechat.service';
import { PrismaService } from '../src/prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

describe('AuthController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('POST /api/v1/auth/login/phone', () => {
    it('returns token for valid phone', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login/phone')
        .send({ phone: '13800000001', password: '123456' })
        .expect(201);
      expect(res.body.code).toBe(0);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.userId).toBeDefined();
      expect(res.body.data.phone).toBe('13800000001');
    });

    it('returns 400 for empty body', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login/phone')
        .send({})
        .expect(400);
    });

    it('rejects an existing passwordless account without writing a password (#144)', async () => {
      const prisma = app.get(PrismaService);
      const phone = '19900000144';
      const openid = 'e2e-passwordless-openid-144';
      await prisma.user.deleteMany({ where: { OR: [{ phone }, { openid }] } });
      // Mirrors a WeChat-registered user: phone bound, password null.
      const victim = await prisma.user.create({
        data: { openid, phone, userType: 1, nickname: 'Victim' },
      });

      try {
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/login/phone')
          .send({ phone, password: 'attacker123' })
          .expect(401);
        expect(res.body.code).not.toBe(0);
        expect(res.body.message).toContain('该账号未设置密码');

        const after = await prisma.user.findUniqueOrThrow({
          where: { id: victim.id },
        });
        expect(after.password).toBeNull();
      } finally {
        await prisma.user.deleteMany({ where: { id: victim.id } });
      }
    });

    it('rejects a disabled account with 403 and issues no token (#149)', async () => {
      const prisma = app.get(PrismaService);
      const phone = '19900000149';
      const openid = 'e2e-disabled-openid-149';
      await prisma.user.deleteMany({ where: { OR: [{ phone }, { openid }] } });
      const disabled = await prisma.user.create({
        data: {
          openid,
          phone,
          userType: 1,
          nickname: 'Disabled',
          password: await bcrypt.hash('correct-pass', 10),
          isActive: false,
        },
      });

      try {
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/login/phone')
          .send({ phone, password: 'correct-pass' })
          .expect(403);
        expect(res.body.code).not.toBe(0);
        expect(res.body.message).toContain('账号已被停用');
        expect(res.body.data?.token).toBeUndefined();
      } finally {
        await prisma.user.deleteMany({ where: { id: disabled.id } });
      }
    });
  });

  describe('concurrent identity registration', () => {
    it('creates at most one user for simultaneous WeChat and phone registration', async () => {
      const auth = app.get(AuthService);
      const wechat = app.get(WechatService);
      const prisma = app.get(PrismaService);
      const phone = '19900000128';
      const openid = 'e2e-wechat-reconcile-openid-128';
      const where = { OR: [{ phone }, { openid }] };

      await prisma.user.deleteMany({ where });
      const code2session = jest
        .spyOn(wechat, 'code2session')
        .mockResolvedValue({
          openid,
          session_key: 'e2e-session-key',
          unionid: undefined,
        });
      const getPhoneNumber = jest
        .spyOn(wechat, 'getPhoneNumberByCode')
        .mockImplementation(async () => {
          await new Promise((resolve) => setTimeout(resolve, 25));
          return phone;
        });

      try {
        const results = await Promise.allSettled([
          auth.loginByWechat({
            code: 'e2e-code',
            phoneCode: 'e2e-phone-code',
          }),
          auth.loginByPhone(phone, '123456'),
        ]);

        expect(results.some(({ status }) => status === 'fulfilled')).toBe(true);
        await expect(prisma.user.count({ where: { phone } })).resolves.toBe(1);
      } finally {
        code2session.mockRestore();
        getPhoneNumber.mockRestore();
        await prisma.user.deleteMany({ where });
      }
    }, 30000);
  });

  describe('App ID duplicate recovery', () => {
    it('relinks the current WeChat identity to the established account', async () => {
      const auth = app.get(AuthService);
      const wechat = app.get(WechatService);
      const prisma = app.get(PrismaService);
      const phone = '19900000125';
      const openid = 'e2e-current-app-openid-125';
      const unionid = 'e2e-current-unionid-125';
      const cleanup = {
        OR: [
          { phone },
          { openid },
          { openid: 'e2e-previous-app-openid-125' },
          { unionid },
        ],
      };

      await prisma.user.deleteMany({ where: cleanup });
      const established = await prisma.user.create({
        data: {
          openid: 'e2e-previous-app-openid-125',
          phone,
          password: await bcrypt.hash('123456', 10),
          userType: 1,
          nickname: 'Existing Player',
        },
      });
      const duplicate = await prisma.user.create({
        data: { openid, unionid, phone, userType: 0 },
      });
      const code2session = jest
        .spyOn(wechat, 'code2session')
        .mockResolvedValue({
          openid,
          session_key: 'e2e-session-key',
          unionid,
        });
      const getPhoneNumber = jest
        .spyOn(wechat, 'getPhoneNumberByCode')
        .mockResolvedValue(phone);

      try {
        const result = await auth.loginByWechat({
          code: 'e2e-code',
          phoneCode: 'e2e-phone-code',
        });
        const [relinked, retired] = await Promise.all([
          prisma.user.findUniqueOrThrow({ where: { id: established.id } }),
          prisma.user.findUnique({ where: { id: duplicate.id } }),
        ]);

        expect(result.userId).toBe(established.id);
        expect(relinked).toMatchObject({
          openid,
          unionid,
          phone,
          isActive: true,
        });
        expect(retired).toBeNull();
      } finally {
        code2session.mockRestore();
        getPhoneNumber.mockRestore();
        await prisma.user.deleteMany({
          where: { id: { in: [established.id, duplicate.id] } },
        });
      }
    }, 30000);
  });

  describe('disabled sessions', () => {
    it('rejects a token after its user is disabled', async () => {
      const prisma = app.get(PrismaService);
      const phone = '19900000126';
      await prisma.user.deleteMany({ where: { phone } });

      try {
        const login = await request(app.getHttpServer())
          .post('/api/v1/auth/login/phone')
          .send({ phone, password: '123456' })
          .expect(201);
        await prisma.user.update({
          where: { id: login.body.data.userId },
          data: { isActive: false },
        });

        await request(app.getHttpServer())
          .get('/api/v1/auth/profile')
          .set('Authorization', `Bearer ${login.body.data.token}`)
          .expect(401);
      } finally {
        await prisma.user.deleteMany({ where: { phone } });
      }
    });
  });

  describe('DELETE /api/v1/auth/account', () => {
    it('hard-deletes a user with applications, memberships, and jobs (RESTRICT FKs)', async () => {
      const prisma = app.get(PrismaService);
      const auth = app.get(AuthService);
      const playerPhone = '19900000199';
      const teamPhone = '19900000198';
      const cleanup = {
        OR: [
          { phone: { in: [playerPhone, teamPhone] } },
          { openid: { in: ['e2e-del-player-openid', 'e2e-del-team-openid'] } },
        ],
      };
      await prisma.user.deleteMany({ where: cleanup });

      // player-user with a player profile
      const playerUser = await prisma.user.create({
        data: {
          openid: 'e2e-del-player-openid',
          phone: playerPhone,
          password: await bcrypt.hash('123456', 10),
          userType: 1,
          nickname: 'Del Player',
          playerProfile: {
            create: {
              realName: 'Del Player',
              nationality: 'CN',
              idNumber: 'enc:del-player',
              gender: 1,
              birthDate: new Date('2000-01-01'),
              height: 180,
              weight: 75,
              preferredFoot: 'right',
              hukouProvince: '北京',
              matchTypes: [],
            },
          },
        },
        include: { playerProfile: true },
      });
      // team-user with a team profile + a job
      const teamUser = await prisma.user.create({
        data: {
          openid: 'e2e-del-team-openid',
          phone: teamPhone,
          password: await bcrypt.hash('123456', 10),
          userType: 2,
          nickname: 'Del Team',
          teamProfile: {
            create: {
              teamName: 'Del Team',
              locationProvince: '北京',
              registrationTypes: [],
              competitions: [],
            },
          },
        },
        include: { teamProfile: true },
      });
      const playerId = playerUser.playerProfile!.id;
      const teamId = teamUser.teamProfile!.id;

      const job = await prisma.job.create({
        data: {
          teamId,
          title: 'Striker wanted',
          positions: [],
          headcount: 1,
          status: 'published',
        },
      });
      // application from the player to the team's job (references player + team + job)
      await prisma.application.create({
        data: { playerId, teamId, jobId: job.id, resumeType: 'profile_link' },
      });
      // player on the team's roster
      await prisma.teamMember.create({
        data: { teamId, playerId, status: 'active', role: 'member' },
      });

      try {
        // Deleting the player must clear its application + membership, then the
        // profile, without tripping the RESTRICT FKs.
        await expect(auth.deleteAccount(playerUser.id)).resolves.toEqual({
          success: true,
        });
        expect(
          await prisma.user.findUnique({ where: { id: playerUser.id } }),
        ).toBeNull();
        expect(await prisma.application.count({ where: { playerId } })).toBe(0);
        expect(await prisma.teamMember.count({ where: { playerId } })).toBe(0);
        expect(
          await prisma.playerProfile.findUnique({ where: { id: playerId } }),
        ).toBeNull();

        // Deleting the team must clear its jobs (and any remaining applications
        // to it) before the team profile.
        await expect(auth.deleteAccount(teamUser.id)).resolves.toEqual({
          success: true,
        });
        expect(await prisma.job.count({ where: { teamId } })).toBe(0);
        expect(
          await prisma.teamProfile.findUnique({ where: { id: teamId } }),
        ).toBeNull();
      } finally {
        // Belt-and-suspenders: clear RESTRICT dependents in case an assertion
        // failed before deleteAccount ran, so the user cleanup can't be blocked.
        await prisma.application.deleteMany({
          where: { OR: [{ playerId }, { teamId }] },
        });
        await prisma.teamMember.deleteMany({
          where: { OR: [{ playerId }, { teamId }] },
        });
        await prisma.job.deleteMany({ where: { teamId } });
        await prisma.user.deleteMany({ where: cleanup });
      }
    }, 30000);
  });

  describe('GET /api/v1/auth/profile', () => {
    it('returns 401 without token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/profile')
        .expect(401);
    });

    it('returns profile with valid token', async () => {
      const token = await getTestToken(app, '13800000002');
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.phone).toBe('13800000002');
    });
  });

  describe('PUT /api/v1/auth/user-type', () => {
    it('updates user type with valid token', async () => {
      const token = await getTestToken(app, '13800000001');
      const res = await request(app.getHttpServer())
        .put('/api/v1/auth/user-type')
        .set('Authorization', `Bearer ${token}`)
        .send({ userType: 1 })
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.userType).toBe(1);
    });
  });
});
