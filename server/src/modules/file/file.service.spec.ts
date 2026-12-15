import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import { FileService } from './file.service';

jest.mock('fs');

const mockedFs = fs as jest.Mocked<typeof fs>;

const UPLOAD_DIR = '/tmp/uploads';

function makeService(prisma: any) {
  const config = {
    get: (key: string, fallback?: any) => {
      if (key === 'UPLOAD_DIR') return UPLOAD_DIR;
      if (key === 'UPLOAD_MAX_SIZE') return 10485760;
      return fallback;
    },
  } as unknown as ConfigService;
  return new FileService(prisma, config, {
    assertImageSafe: jest.fn(),
  } as any);
}

function makeFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'photo',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: 1024,
    buffer: Buffer.from('img-bytes'),
    stream: undefined as any,
    destination: '',
    filename: '',
    path: '',
    ...overrides,
  };
}

describe('FileService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedFs.existsSync.mockReturnValue(true);
  });

  describe('uploadFile', () => {
    const create = jest.fn(({ data }) => ({ id: 7, ...data }));
    const service = () => makeService({ fileRecord: { create } });

    it('rejects unsupported mime types', async () => {
      const service = makeService({});
      await expect(
        service.uploadFile(makeFile({ mimetype: 'application/pdf' }), 1),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('derives the extension from the mimetype, not the (extensionless) original name', async () => {
      const result = await service().uploadFile(
        makeFile({ originalname: 'wxfile://tmp_abc', mimetype: 'image/png' }),
        1,
      );

      expect(result.url).toMatch(/^\/uploads\/\d+-[a-z0-9]+\.png$/);
      expect(mockedFs.writeFileSync).toHaveBeenCalled();
    });

    it('writes an at-limit logo and its backup atomically without returning the blob', async () => {
      const buffer = Buffer.alloc(10 * 1024 * 1024, 42);
      const result = await service().uploadFile(
        makeFile({ size: buffer.length, buffer }), 1, 'logo',
      );

      const { data } = create.mock.calls[0][0];
      expect(data.purpose).toBe('logo');
      expect(buffer.equals(data.backup.create.data)).toBe(true);
      expect(data.backup.create.mimeType).toBe('image/jpeg');
      expect(result).toEqual({ url: data.fileUrl, fileType: 'image/jpeg', fileSize: buffer.length });
    });

    it('removes the disk file if the nested backup write fails', async () => {
      create.mockImplementationOnce(() => { throw new Error('backup failed') });
      await expect(service().uploadFile(makeFile(), 1)).rejects.toThrow('backup failed');
      expect(mockedFs.unlinkSync).toHaveBeenCalledWith(mockedFs.writeFileSync.mock.calls[0][0]);
    });
  });

  describe('restoreFiles', () => {
    it('restores only missing files and fetches the blob lazily', async () => {
      const findMany = jest.fn().mockResolvedValue([
        { id: 1, fileRecord: { id: 11, fileUrl: '/uploads/present.png' } },
        { id: 2, fileRecord: { id: 12, fileUrl: '/uploads/missing.png' } },
      ]);
      const findUnique = jest
        .fn()
        .mockResolvedValue({ data: Buffer.from('restored-bytes') });
      const prisma = { imageBackup: { findMany, findUnique } };
      const service = makeService(prisma);

      // present.png exists, missing.png does not
      mockedFs.existsSync.mockImplementation((p: any) => String(p).includes('present'));

      const result = await service.restoreFiles();

      expect(result).toMatchObject({ restored: 1, skipped: 1, failed: 0 });
      // blob only fetched for the missing file
      expect(findUnique).toHaveBeenCalledTimes(1);
      expect(findUnique).toHaveBeenCalledWith({ where: { id: 2 }, select: { data: true } });
      expect(mockedFs.writeFileSync).toHaveBeenCalledTimes(1);
    });
  });

  describe('onModuleInit', () => {
    it('restores on startup and never throws', async () => {
      const prisma = {
        imageBackup: { findMany: jest.fn().mockRejectedValue(new Error('db down')) },
      };
      const service = makeService(prisma);
      await expect(service.onModuleInit()).resolves.toBeUndefined();
    });
  });
});
