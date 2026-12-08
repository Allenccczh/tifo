# ImageBackup: MySQL BLOB Dual-Write Backup for Uploaded Images

## Summary

Add an `ImageBackup` table that stores uploaded images as MySQL BLOB data alongside the existing file system storage. This provides redundancy — if the disk loses files, they can be restored from the database.

## Scope

- **In scope:** Files uploaded through `POST /files/upload` (the `FileService.uploadFile()` path)
- **Out of scope:** External URLs (WeChat avatars, etc.) stored directly in profile fields

## Data Model

New Prisma model:

```prisma
model ImageBackup {
  id           Int        @id @default(autoincrement())
  fileRecordId Int        @unique
  fileRecord   FileRecord @relation(fields: [fileRecordId], references: [id], onDelete: Cascade)
  data         Bytes      // LONGBLOB — raw image binary
  mimeType     String     @db.VarChar(20)
  createdAt    DateTime   @default(now())

  @@index([fileRecordId])
}
```

`FileRecord` gains an optional reverse relation: `backup ImageBackup?`

When a `FileRecord` is deleted (cascade from User), the associated `ImageBackup` is also deleted.

## Write Flow

Modified `FileService.uploadFile()`:

1. Validate file (existing logic: type, size)
2. Generate unique filename (existing logic)
3. **Transaction:**
   a. Write file to disk
   b. Create `FileRecord` in DB
   c. Create `ImageBackup` with file buffer + mimeType, linked to `FileRecord`
4. If transaction fails, clean up the disk file
5. Return `{ url, fileType, fileSize }` (unchanged response)

The file buffer is already available in memory from the Multer upload — no extra disk read needed.

## Restore API

`POST /admin/files/restore` — protected by admin auth.

### Behavior

- **No parameters:** Scan all `ImageBackup` records. For each, check if the corresponding file exists on disk (using `FileRecord.fileUrl`). Restore missing files from `ImageBackup.data`.
- **With `fileRecordId` parameter:** Restore a single specific file.

### Response

```json
{
  "code": 0,
  "data": {
    "restored": 3,
    "skipped": 47,
    "failed": 0,
    "details": [
      { "fileRecordId": 12, "fileUrl": "/uploads/1234-abc.jpg", "status": "restored" },
      { "fileRecordId": 15, "fileUrl": "/uploads/5678-def.png", "status": "restored" }
    ]
  }
}
```

## What Stays the Same

- Upload API signature — clients are unaffected
- `FileRecord` queries — BLOB lives in a separate table, no performance impact
- Static file serving via `ServeStaticModule` at `/uploads`
- File validation rules (JPEG/PNG only, 10 MB max)

## Considerations

- **Database size:** Each image adds up to 10 MB to the database. MySQL handles LONGBLOB fine, but DB backups will grow. Monitor `mysqldump` times as data accumulates.
- **Transaction safety:** Disk write happens inside the transaction boundary. If the DB insert fails, the orphaned disk file is cleaned up in a `catch` block.
- **No deduplication:** If the same image is uploaded twice, it gets two `ImageBackup` rows. This matches the existing `FileRecord` behavior.
