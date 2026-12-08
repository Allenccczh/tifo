# ImageBackup Dual-Write Implementation Plan

> **Status: Implemented.** The `ImageBackup` model ships in [server/prisma/schema.prisma](../../../server/prisma/schema.prisma) and the dual-write / restore logic lives in [server/src/modules/file/file.service.ts](../../../server/src/modules/file/file.service.ts). Kept here as historical reference; unchecked boxes below should be read as "already done", not "to do".

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a MySQL BLOB backup table for uploaded images with a restore API, providing redundancy alongside the existing file system.

**Architecture:** New `ImageBackup` model with 1:1 relation to `FileRecord`. `FileService.uploadFile()` wraps disk write + both DB inserts in a transaction. Admin restore endpoint scans for missing files and restores them from BLOB data.

**Tech Stack:** Prisma (migration + model), NestJS (service + controller), Jest/supertest (E2E tests)

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `server/prisma/schema.prisma` | Add `ImageBackup` model, add `backup` relation to `FileRecord` |
| Modify | `server/src/modules/file/file.service.ts` | Dual-write logic in `uploadFile()`, add `restoreFiles()` method |
| Modify | `server/src/modules/admin/admin.controller.ts` | Add `POST /admin/files/restore` endpoint |
| Modify | `server/src/modules/admin/admin.service.ts` | Add `restoreFiles()` method delegating to `FileService` |
| Modify | `server/src/modules/admin/admin.module.ts` | Import `FileModule` |
| Create | `server/test/file-backup.e2e-spec.ts` | E2E tests for dual-write and restore |

---

### Task 1: Prisma Schema — Add ImageBackup Model

**Files:**
- Modify: `server/prisma/schema.prisma:294-308`

- [ ] **Step 1: Add `backup` relation to FileRecord and new ImageBackup model**

In `server/prisma/schema.prisma`, add the `backup` field to `FileRecord` and the new `ImageBackup` model after it:

```prisma
// ============================================================
// file_record — 文件上传记录
// ============================================================
model FileRecord {
  id        Int      @id @default(autoincrement()) @db.UnsignedInt
  userId    Int      @map("user_id") @db.UnsignedInt
  fileUrl   String   @map("file_url") @db.VarChar(500)
  fileType  String?  @map("file_type") @db.VarChar(20)
  fileSize  Int?     @map("file_size") @db.UnsignedInt
  purpose   String?  @db.VarChar(50)
  createdAt DateTime @default(now()) @map("created_at")

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  backup    ImageBackup?

  @@index([userId], map: "idx_file_user")
  @@index([purpose], map: "idx_file_purpose")
  @@map("file_record")
}

// ============================================================
// image_backup — 图片 BLOB 备份（双写冗余）
// ============================================================
model ImageBackup {
  id           Int        @id @default(autoincrement()) @db.UnsignedInt
  fileRecordId Int        @unique @map("file_record_id") @db.UnsignedInt
  data         Bytes      // LONGBLOB
  mimeType     String     @map("mime_type") @db.VarChar(20)
  createdAt    DateTime   @default(now()) @map("created_at")

  fileRecord   FileRecord @relation(fields: [fileRecordId], references: [id], onDelete: Cascade)

  @@map("image_backup")
}
```

- [ ] **Step 2: Generate and apply migration**

Run from `server/`:

```bash
pnpm run db:migrate
```

When prompted for a migration name, enter: `add_image_backup`

Expected: Migration created and applied. Prisma Client regenerated.

- [ ] **Step 3: Verify migration**

Run from `server/`:

```bash
pnpm run db:generate
```

Expected: `✔ Generated Prisma Client`

- [ ] **Step 4: Commit**

```bash
git add server/prisma/schema.prisma server/prisma/migrations/
git commit -m "feat: add ImageBackup model for BLOB dual-write backup"
```

---

### Task 2: Dual-Write in FileService.uploadFile()

**Files:**
- Modify: `server/src/modules/file/file.service.ts`

- [ ] **Step 1: Write the E2E test for dual-write**

Create `server/test/file-backup.e2e-spec.ts`:

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import * as path from 'path';
import * as fs from 'fs';
import { createTestApp } from './test-utils';
import { getTestToken } from './auth-helper';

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
      const prisma = app.get('PrismaService');
      const fileRecord = await prisma.fileRecord.findFirst({
        where: { fileUrl: res.body.data.url },
        include: { backup: true },
      });

      expect(fileRecord).toBeDefined();
      expect(fileRecord.backup).toBeDefined();
      expect(fileRecord.backup.mimeType).toBe('image/png');
      expect(fileRecord.backup.data.length).toBe(pngBuffer.length);
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run from `server/`:

```bash
pnpm run test:e2e -- --testPathPattern=file-backup
```

Expected: FAIL — `fileRecord.backup` is `null` (no backup written yet).

- [ ] **Step 3: Implement dual-write in FileService**

Replace the contents of `server/src/modules/file/file.service.ts`:

```typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class FileService {
  private uploadDir: string;
  private maxSize: number;
  private allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR', './runtime/uploads');
    this.maxSize = this.configService.get<number>('UPLOAD_MAX_SIZE', 10485760);

    // Ensure upload directory exists
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    userId: number,
    purpose?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (!this.allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only jpg, jpeg, and png files are allowed');
    }

    if (file.size > this.maxSize) {
      throw new BadRequestException(`File size exceeds ${this.maxSize / 1024 / 1024}MB limit`);
    }

    // Generate unique filename
    const ext = path.extname(file.originalname);
    const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}${ext}`;
    const filePath = path.join(this.uploadDir, filename);

    // Save file to disk
    fs.writeFileSync(filePath, file.buffer);

    try {
      // Transaction: create FileRecord + ImageBackup atomically
      const record = await this.prisma.$transaction(async (tx) => {
        const fileRecord = await tx.fileRecord.create({
          data: {
            userId,
            fileUrl: `/uploads/${filename}`,
            fileType: file.mimetype,
            fileSize: file.size,
            purpose: purpose || null,
          },
        });

        await tx.imageBackup.create({
          data: {
            fileRecordId: fileRecord.id,
            data: file.buffer,
            mimeType: file.mimetype,
          },
        });

        return fileRecord;
      });

      return {
        url: record.fileUrl,
        fileType: record.fileType,
        fileSize: record.fileSize,
      };
    } catch (error) {
      // Transaction failed — clean up disk file
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      throw error;
    }
  }

  async restoreFiles(fileRecordId?: number): Promise<{
    restored: number;
    skipped: number;
    failed: number;
    details: { fileRecordId: number; fileUrl: string; status: string }[];
  }> {
    const where = fileRecordId ? { fileRecordId } : {};
    const backups = await this.prisma.imageBackup.findMany({
      where,
      include: { fileRecord: { select: { id: true, fileUrl: true } } },
    });

    let restored = 0;
    let skipped = 0;
    let failed = 0;
    const details: { fileRecordId: number; fileUrl: string; status: string }[] = [];

    for (const backup of backups) {
      const fileUrl = backup.fileRecord.fileUrl;
      // fileUrl is like "/uploads/filename.ext" — map to disk path
      const relativePath = fileUrl.replace(/^\/uploads\//, '');
      const diskPath = path.join(this.uploadDir, relativePath);

      if (fs.existsSync(diskPath)) {
        skipped++;
        continue;
      }

      try {
        fs.writeFileSync(diskPath, backup.data);
        restored++;
        details.push({
          fileRecordId: backup.fileRecord.id,
          fileUrl,
          status: 'restored',
        });
      } catch {
        failed++;
        details.push({
          fileRecordId: backup.fileRecord.id,
          fileUrl,
          status: 'failed',
        });
      }
    }

    return { restored, skipped, failed, details };
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run from `server/`:

```bash
pnpm run test:e2e -- --testPathPattern=file-backup
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/file/file.service.ts server/test/file-backup.e2e-spec.ts
git commit -m "feat: dual-write uploaded images to ImageBackup BLOB table"
```

---

### Task 3: Admin Restore Endpoint

**Files:**
- Modify: `server/src/modules/admin/admin.module.ts`
- Modify: `server/src/modules/admin/admin.service.ts`
- Modify: `server/src/modules/admin/admin.controller.ts`
- Modify: `server/test/file-backup.e2e-spec.ts`

- [ ] **Step 1: Write the E2E test for restore**

Append to `server/test/file-backup.e2e-spec.ts`, inside the outer `describe` block:

```typescript
  describe('POST /api/v1/admin/files/restore', () => {
    let adminToken: string;

    beforeAll(async () => {
      // ADMIN_PHONE from .env seeds an admin user
      const prisma = app.get('PrismaService');
      const adminUser = await prisma.user.findFirst({
        where: { userType: 9 },
      });
      if (adminUser) {
        adminToken = await getTestToken(app, adminUser.phone);
      }
    });

    it('restores a deleted file from backup', async () => {
      // Upload a file first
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

    it('returns 401 without admin role', async () => {
      const userToken = await getTestToken(app, '13800000002');
      await request(app.getHttpServer())
        .post('/api/v1/admin/files/restore')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run from `server/`:

```bash
pnpm run test:e2e -- --testPathPattern=file-backup
```

Expected: FAIL — 404 (route does not exist yet).

- [ ] **Step 3: Import FileModule into AdminModule**

In `server/src/modules/admin/admin.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { FileModule } from '../file/file.module';

@Module({
  imports: [FileModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
```

- [ ] **Step 4: Add restoreFiles to AdminService**

In `server/src/modules/admin/admin.service.ts`, add the `FileService` dependency and method.

Add import at top:

```typescript
import { FileService } from '../file/file.service';
```

Add to constructor:

```typescript
constructor(
  private prisma: PrismaService,
  private fileService: FileService,
) {}
```

Add method at end of class:

```typescript
async restoreFiles(fileRecordId?: number) {
  return this.fileService.restoreFiles(fileRecordId);
}
```

- [ ] **Step 5: Add restore endpoint to AdminController**

In `server/src/modules/admin/admin.controller.ts`, add the endpoint.

Add `ParseIntPipe` is already imported. Add `Optional` from `@nestjs/common` if needed for the query param.

Add at end of class:

```typescript
@Post('files/restore')
restoreFiles(@Query('fileRecordId') fileRecordId?: string) {
  const id = fileRecordId ? parseInt(fileRecordId, 10) : undefined;
  return this.adminService.restoreFiles(id);
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run from `server/`:

```bash
pnpm run test:e2e -- --testPathPattern=file-backup
```

Expected: All tests PASS.

- [ ] **Step 7: Commit**

```bash
git add server/src/modules/admin/ server/test/file-backup.e2e-spec.ts
git commit -m "feat: add admin file restore endpoint to recover images from DB backup"
```

---

### Task 4: Verify Full Build

- [ ] **Step 1: Run all E2E tests**

Run from `server/`:

```bash
pnpm run test:e2e
```

Expected: All tests pass, no regressions.

- [ ] **Step 2: Run build**

Run from `server/`:

```bash
pnpm run build
```

Expected: Clean compile, no TypeScript errors.

- [ ] **Step 3: Commit (if any fixes were needed)**

Only if changes were made to fix issues:

```bash
git add -A
git commit -m "fix: address issues found during verification"
```
