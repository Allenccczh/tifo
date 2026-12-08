import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-utils';

describe('DictController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('GET /api/v1/dict/positions', () => {
    it('returns positions list', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/dict/positions')
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('GET /api/v1/dict/tactical-roles', () => {
    it('returns tactical roles grouped by position', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/dict/tactical-roles')
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(typeof res.body.data).toBe('object');
      expect(res.body.data).not.toBeNull();
    });
  });

  describe('GET /api/v1/dict/competitions', () => {
    it('returns competitions list', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/dict/competitions')
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('GET /api/v1/dict/role-categories', () => {
    it('returns role categories list', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/dict/role-categories')
        .expect(200);
      expect(res.body.code).toBe(0);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });
});
