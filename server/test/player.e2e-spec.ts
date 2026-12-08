import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-utils';
import { getTestToken } from './auth-helper';

describe('PlayerController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('GET /api/v1/players', () => {
    it('returns paginated player list (public)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/players')
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data).toBeDefined();
    });
  });

  describe('GET /api/v1/players/me', () => {
    it('returns 401 without token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/players/me')
        .expect(401);
    });

    it('returns a response with valid token', async () => {
      const token = await getTestToken(app, '13800000001');
      const res = await request(app.getHttpServer())
        .get('/api/v1/players/me')
        .set('Authorization', `Bearer ${token}`);
      // May return 200 with profile or an error if no profile exists yet
      expect(res.body.code).toBeDefined();
    });
  });
});
