import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import { createTestApp } from './test-utils';
import { getTestToken } from './auth-helper';
import { PrismaService } from '../src/prisma/prisma.service';

describe('File Backup (e2e)', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    token = await getTestToken(app, '13800000001');
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('POST /api/v1/files/upload — dual write', () => {
    it('creates ImageBackup record alongside FileRecord', async () => {
      // Create a minimal 1x1 red PNG (68 bytes)
      const pngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
        'base64',
      );

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', pngBuffer, 'test.png')
        .expect(201);

      expect(res.body.code).toBe(0);
      expect(res.body.data.url).toMatch(/^\/uploads\//);

      // Verify backup exists via Prisma
      const prisma = app.get(PrismaService);
      const fileRecord = await prisma.fileRecord.findFirst({
        where: { fileUrl: res.body.data.url },
        include: { backup: true },
      });

      expect(fileRecord).toBeDefined();
      expect(fileRecord!.backup).toBeDefined();
      expect(fileRecord!.backup!.mimeType).toBe('image/png');
      expect(fileRecord!.backup!.data.length).toBe(pngBuffer.length);
    });
  });

  describe('POST /api/v1/admin/files/restore', () => {
    let adminToken: string;

    beforeAll(async () => {
      const prisma = app.get(PrismaService);
      const adminUser = await prisma.user.findFirst({
        where: { userType: 9 },
      });
      if (adminUser) {
        adminToken = await getTestToken(app, adminUser.phone!);
      }
    });

    it('restores a deleted file from backup', async () => {
      const pngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
        'base64',
      );

      const uploadRes = await request(app.getHttpServer())
        .post('/api/v1/files/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', pngBuffer, 'restore-test.png')
        .expect(201);

      const fileUrl = uploadRes.body.data.url;
      const filename = fileUrl.replace('/uploads/', '');
      const uploadDir = process.env.UPLOAD_DIR || './runtime/uploads';
      const diskPath = path.join(uploadDir, filename);

      // Delete the file from disk
      if (fs.existsSync(diskPath)) {
        fs.unlinkSync(diskPath);
      }
      expect(fs.existsSync(diskPath)).toBe(false);

      // Call restore
      const restoreRes = await request(app.getHttpServer())
        .post('/api/v1/admin/files/restore')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);

      expect(restoreRes.body.code).toBe(0);
      expect(restoreRes.body.data.restored).toBeGreaterThanOrEqual(1);

      // Verify file is back on disk
      expect(fs.existsSync(diskPath)).toBe(true);
      const restoredData = fs.readFileSync(diskPath);
      expect(restoredData.length).toBe(pngBuffer.length);
    });

    it('returns 403 without admin role', async () => {
      const userToken = await getTestToken(app, '13800000002');
      await request(app.getHttpServer())
        .post('/api/v1/admin/files/restore')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });
  });
});
