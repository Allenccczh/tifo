import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-utils';

describe('MatchController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('GET /api/v1/matches', () => {
    it('returns paginated match list (public)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/matches')
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data).toBeDefined();
    });
  });
});
