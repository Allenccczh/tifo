import { Injectable, BadRequestException, NotFoundException, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import * as path from 'path';
import * as fs from 'fs';

export const AGENT_PROOF_PURPOSE = 'agent_company_proof';

// Supported image formats. Maps mimetype -> canonical file extension so stored
// files always have a correct extension (and therefore correct Content-Type
// when served by ServeStaticModule), regardless of the original filename.
const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

@Injectable()
export class FileService implements OnModuleInit {
  private readonly logger = new Logger(FileService.name);
  private uploadDir: string;
  private maxSize: number;
  private allowedTypes = Object.keys(MIME_EXTENSIONS);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private contentSecurity: ContentSecurityService,
  ) {
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR', './runtime/uploads');
    this.maxSize = this.configService.get<number>('UPLOAD_MAX_SIZE', 10485760);

    // Ensure upload directory exists
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  // Disk-stored uploads are not guaranteed to survive a container/volume
  // recreation, which leaves DB FileRecords pointing at missing files (broken
  // images everywhere). Every upload is mirrored into the ImageBackup table, so
  // re-materialize any missing files from that backup on startup.
  async onModuleInit(): Promise<void> {
    try {
      const result = await this.restoreFiles();
      if (result.restored > 0 || result.failed > 0) {
        this.logger.log(
          `Image backup restore: ${result.restored} restored, ${result.skipped} present, ${result.failed} failed`,
        );
      }
    } catch (error) {
      this.logger.error('Image backup restore on startup failed', error as Error);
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
      throw new BadRequestException('Only jpg, jpeg, png, webp, and gif images are allowed');
    }

    if (file.size > this.maxSize) {
      throw new BadRequestException(`File size exceeds ${this.maxSize / 1024 / 1024}MB limit`);
    }

    // Screen the image with WeChat content-security before persisting it.
    await this.contentSecurity.assertImageSafe(file.buffer, file.mimetype, userId);

    if (purpose === AGENT_PROOF_PURPOSE) {
      const { id } = await this.prisma.agentProof.create({
        data: { userId, mimeType: file.mimetype, data: new Uint8Array(file.buffer) }, select: { id: true },
      });
      return { id, url: `/files/agent-proofs/${id}`, fileType: file.mimetype, fileSize: file.size };
    }

    // Generate unique filename. Derive the extension from the mimetype so the
    // file is always served with the correct Content-Type even when the client
    // (e.g. a WeChat temp file) provides no usable extension.
    const ext = MIME_EXTENSIONS[file.mimetype] || path.extname(file.originalname) || '';
    const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}${ext}`;
    const filePath = path.join(this.uploadDir, filename);

    fs.writeFileSync(filePath, file.buffer);

    try {
      // Create FileRecord + ImageBackup atomically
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
            data: new Uint8Array(file.buffer),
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
      // Clean up disk file if transaction fails
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Ignore cleanup errors
      }
      throw error;
    }
  }

  async getAgentProof(id: number, userId: number, isAdmin: boolean) {
    const proof = await this.prisma.agentProof.findFirst({
      where: { id, ...(!isAdmin && { userId }) }, select: { mimeType: true, data: true },
    });
    if (!proof) throw new NotFoundException('证明图片不存在');
    return proof;
  }

  async restoreFiles(fileRecordId?: number): Promise<{
    restored: number;
    skipped: number;
    failed: number;
    details: { fileRecordId: number; fileUrl: string; status: string }[];
  }> {
    const where = fileRecordId ? { fileRecordId } : {};

    // Load metadata only (no blob) to decide what needs restoring, so startup
    // stays cheap when files are already on disk.
    const backups = await this.prisma.imageBackup.findMany({
      where,
      select: {
        id: true,
        fileRecord: { select: { id: true, fileUrl: true } },
      },
    });

    let restored = 0;
    let skipped = 0;
    let failed = 0;
    const details: { fileRecordId: number; fileUrl: string; status: string }[] = [];

    for (const backup of backups) {
      const fileUrl = backup.fileRecord.fileUrl;
      if (!fileUrl.startsWith('/uploads/')) continue;
      const relativePath = fileUrl.replace(/^\/uploads\//, '');
      const diskPath = path.join(this.uploadDir, relativePath);

      if (fs.existsSync(diskPath)) {
        skipped++;
        continue;
      }

      try {
        const full = await this.prisma.imageBackup.findUnique({
          where: { id: backup.id },
          select: { data: true },
        });
        if (!full) {
          failed++;
          details.push({ fileRecordId: backup.fileRecord.id, fileUrl, status: 'failed' });
          continue;
        }
        fs.mkdirSync(path.dirname(diskPath), { recursive: true });
        fs.writeFileSync(diskPath, full.data);
        restored++;
        details.push({ fileRecordId: backup.fileRecord.id, fileUrl, status: 'restored' });
      } catch {
        failed++;
        details.push({ fileRecordId: backup.fileRecord.id, fileUrl, status: 'failed' });
      }
    }

    return { restored, skipped, failed, details };
  }
}
