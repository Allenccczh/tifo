import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { WechatService } from './wechat.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn(),
}));

jest.mock('fs', () => ({
  existsSync: jest.fn(),
  unlinkSync: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
    userRole: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      count: jest.Mock;
    };
    playerProfile: { count: jest.Mock; findUnique: jest.Mock };
    teamProfile: { count: jest.Mock; findUnique: jest.Mock };
    agentProfile: { findUnique: jest.Mock };
    fileRecord: { findMany: jest.Mock };
    conversationState: { deleteMany: jest.Mock };
    application: { deleteMany: jest.Mock };
    teamMember: { deleteMany: jest.Mock };
    job: { findMany: jest.Mock; deleteMany: jest.Mock };
    profileReview: { updateMany: jest.Mock };
    auditLog: { updateMany: jest.Mock };
  };
  let jwtService: { sign: jest.Mock };
  let wechatService: {
    code2session: jest.Mock;
    getPhoneNumberByCode: jest.Mock;
    decryptPhone: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn((callback) => callback(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([{ hasData: 0n }]),
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({count:1}),
        delete: jest.fn(),
      },
      userRole: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(2),
      },
      playerProfile: {
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      agentProfile: { findUnique: jest.fn().mockResolvedValue(null) },
      teamProfile: {
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      fileRecord: { findMany: jest.fn().mockResolvedValue([]) },
      conversationState: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      application: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      teamMember: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      job: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      profileReview: { updateMany: jest.fn() },
      auditLog: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    jwtService = { sign: jest.fn().mockReturnValue('test-token') };
    wechatService = {
      code2session: jest.fn(),
      getPhoneNumberByCode: jest.fn(),
      decryptPhone: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        { provide: WechatService, useValue: wechatService },
        {
          provide: ContentSecurityService,
          useValue: { assertTextSafe: jest.fn(), assertImageSafe: jest.fn() },
        },
        { provide: ConfigService, useValue: { get: jest.fn(() => '/tmp/uploads') } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('loginByWechat', () => {
    const dto = { code: 'wx-code', phoneCode: 'phone-code' };
    const legacyDto = { code: 'wx-code', encryptedData: 'enc', iv: 'iv123' };
    const sessionResult = {
      openid: 'openid-1',
      session_key: 'sk-1',
      unionid: 'uid-1',
    };

    it('rejects requests without current or legacy phone credentials', async () => {
      await expect(service.loginByWechat({ code: 'wx-code' })).rejects.toThrow(
        'phoneCode or encryptedData/iv is required',
      );

      expect(wechatService.code2session).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('creates a new user when none exists and returns token', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000001');
      prisma.user.findUnique.mockResolvedValue(null);
      const createdUser = {
        id: 1,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000001',
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.loginByWechat(dto);

      expect(wechatService.code2session).toHaveBeenCalledWith('wx-code');
      expect(wechatService.getPhoneNumberByCode).toHaveBeenCalledWith(
        'phone-code',
      );
      expect(wechatService.decryptPhone).not.toHaveBeenCalled();
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { openid: 'openid-1' },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          openid: 'openid-1',
          unionid: 'uid-1',
          phone: '13800000001',
          userType: 0,
        },
      });
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 1,
        roles: [],
        activeRole: null,
      });
      expect(result).toEqual({
        token: 'test-token',
        userId: 1,
        userType: 0,
        roles: [],
        nickname: null,
        avatarUrl: null,
        phone: '13800000001',
      });
    });

    it('returns existing user without creating when user already exists', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000001');
      const existingUser = {
        id: 2,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000001',
        userType: 1,
        nickname: 'Player',
        avatarUrl: 'http://avatar.jpg',
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(existingUser);

      const result = await service.loginByWechat(dto);

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(result).toEqual({
        token: 'test-token',
        userId: 2,
        userType: 1,
        roles: [],
        nickname: 'Player',
        avatarUrl: 'http://avatar.jpg',
        phone: '13800000001',
      });
    });

    it('rejects a disabled account resolved by WeChat and does not sign a token (#149)', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000001');
      const disabledUser = {
        id: 2,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000001',
        userType: 1,
        nickname: 'Player',
        avatarUrl: 'http://avatar.jpg',
        isActive: false,
      };
      prisma.user.findUnique.mockResolvedValue(disabledUser);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('never relinks a disabled account to a new WeChat identity (#149)', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000001');
      // Disabled account owns the verified phone but a different openid, so the
      // phoneUser branch would rebind openid/unionid onto it before returning.
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 20,
          openid: 'openid-old',
          unionid: null,
          phone: '13800000001',
          userType: 1,
          nickname: 'Player',
          avatarUrl: 'http://avatar.jpg',
          isActive: false,
        },
      ]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.delete).not.toHaveBeenCalled();
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('never deletes duplicates or rebinds identity when the canonical account is disabled (#149)', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000001');
      // App ID duplicate shape from #125: an uninitialized active row holds the
      // current openid while a disabled row holds the verified phone.
      // isUninitializedUser() requires isActive, so the disabled row is scored
      // "established" and repairAppIdDuplicates would pick it as canonical,
      // delete the active duplicate and rebind the openid onto it.
      const uninitializedUser = {
        id: 10,
        openid: 'openid-1',
        unionid: null,
        phone: '13800000001',
        userType: 0,
        password: null,
        nickname: null,
        avatarUrl: null,
        incognitoView: false,
        profileViewsSeenAt: null,
        isActive: true,
      };
      prisma.user.findUnique.mockImplementation(({ where }) =>
        Promise.resolve('unionid' in where ? null : uninitializedUser),
      );
      prisma.user.findMany.mockResolvedValue([
        {
          id: 20,
          openid: 'openid-old',
          unionid: null,
          phone: '13800000001',
          userType: 1,
          password: 'hashed',
          nickname: 'Player',
          avatarUrl: 'http://avatar.jpg',
          incognitoView: false,
          profileViewsSeenAt: null,
          isActive: false,
        },
      ]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('updates phone when existing user has no phone', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000002');
      const existingUser = {
        id: 3,
        openid: 'openid-1',
        phone: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(existingUser);
      const updatedUser = {
        ...existingUser,
        phone: '13800000002',
        unionid: 'uid-1',
        isActive: true,
      };
      prisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.loginByWechat(dto);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { phone: '13800000002', unionid: 'uid-1' },
      });
      expect(result.phone).toBe('13800000002');
    });

    it('relinks a unique verified-phone user to the new WeChat identity', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000005');
      const existingUser = {
        id: 7,
        openid: 'old-app-openid',
        unionid: null,
        phone: '13800000005',
        userType: 1,
        nickname: 'Existing Player',
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([existingUser]);
      prisma.user.update.mockResolvedValue({
        ...existingUser,
        openid: 'openid-1',
        unionid: 'uid-1',
        isActive: true,
      });

      const result = await service.loginByWechat(dto);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 7 },
        data: { openid: 'openid-1', unionid: 'uid-1' },
      });
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(result.userId).toBe(7);
    });

    it('repairs an uninitialized App ID duplicate and restores the established account', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000005');
      const establishedUser = {
        id: 7,
        openid: 'old-app-openid',
        unionid: null,
        phone: '13800000005',
        password: 'hashed-password',
        userType: 1,
        nickname: 'Existing Player',
        avatarUrl: null,
        isActive: true,
      };
      const duplicateUser = {
        id: 17,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000005',
        password: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(duplicateUser);
      prisma.user.findMany.mockResolvedValue([establishedUser, duplicateUser]);
      prisma.user.update.mockImplementation(({ where, data }) =>
        Promise.resolve({
          ...(where.id === establishedUser.id
            ? establishedUser
            : duplicateUser),
          ...data,
        }),
      );

      const result = await service.loginByWechat(dto);

      expect(prisma.user.delete).toHaveBeenCalledWith({
        where: { id: 17 },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 7 },
        data: { openid: 'openid-1', unionid: 'uid-1' },
      });
      expect(result).toEqual(
        expect.objectContaining({
          userId: 7,
          userType: 1,
          nickname: 'Existing Player',
          phone: '13800000005',
        }),
      );
    });

    it('does not auto-repair duplicate established accounts', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000007');
      prisma.user.findUnique.mockResolvedValue({
        id: 9,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000007',
        password: null,
        userType: 2,
        nickname: 'New Team',
        avatarUrl: null,
        isActive: true,
      });
      prisma.user.findMany.mockResolvedValue([
        {
          id: 8,
          openid: 'old-openid',
          unionid: null,
          phone: '13800000007',
          password: 'hashed-password',
          userType: 1,
          nickname: 'Existing Player',
          avatarUrl: null,
          isActive: true,
        },
        {
          id: 9,
          openid: 'openid-1',
          unionid: 'uid-1',
          phone: '13800000007',
          password: null,
          userType: 2,
          nickname: 'New Team',
          avatarUrl: null,
          isActive: true,
        },
      ]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('does not auto-repair an uninitialized duplicate that owns data', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000007');
      const establishedUser = {
        id: 8,
        openid: 'old-openid',
        unionid: null,
        phone: '13800000007',
        password: 'hashed-password',
        userType: 1,
        nickname: 'Existing Player',
        avatarUrl: null,
        isActive: true,
      };
      const duplicateUser = {
        id: 9,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000007',
        password: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(duplicateUser);
      prisma.user.findMany.mockResolvedValue([establishedUser, duplicateUser]);
      prisma.$queryRaw.mockResolvedValue([{ hasData: 1n }]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('uses related data to identify an otherwise uninitialized canonical user', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000007');
      const duplicateUser = {
        id: 9,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000007',
        password: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
        incognitoView: false,
        profileViewsSeenAt: null,
      };
      const canonicalUser = {
        ...duplicateUser,
        id: 8,
        openid: 'old-openid',
        unionid: null,
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(duplicateUser);
      prisma.user.findMany.mockResolvedValue([canonicalUser, duplicateUser]);
      prisma.$queryRaw
        .mockResolvedValueOnce([{ hasData: 0n }])
        .mockResolvedValueOnce([{ hasData: 1n }]);
      prisma.user.update.mockResolvedValue({
        ...canonicalUser,
        openid: 'openid-1',
        unionid: 'uid-1',
        isActive: true,
      });

      const result = await service.loginByWechat(dto);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 9 } });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 8 },
        data: { openid: 'openid-1', unionid: 'uid-1' },
      });
      expect(result.userId).toBe(8);
    });

    it.each([
      { incognitoView: true },
      { profileViewsSeenAt: new Date('2026-08-01T00:00:00Z') },
    ])(
      'does not auto-repair a duplicate with User settings',
      async (settings) => {
        wechatService.code2session.mockResolvedValue(sessionResult);
        wechatService.getPhoneNumberByCode.mockResolvedValue('13800000007');
        const duplicateUser = {
          id: 9,
          openid: 'openid-1',
          unionid: 'uid-1',
          phone: '13800000007',
          password: null,
          userType: 0,
          nickname: null,
          avatarUrl: null,
          isActive: true,
          incognitoView: false,
          profileViewsSeenAt: null,
          ...settings,
        };
        prisma.user.findUnique.mockResolvedValue(duplicateUser);
        prisma.user.findMany.mockResolvedValue([
          {
            id: 8,
            openid: 'old-openid',
            unionid: null,
            phone: '13800000007',
            password: 'hashed-password',
            userType: 1,
            nickname: 'Existing Player',
            avatarUrl: null,
            isActive: true,
          },
          duplicateUser,
        ]);

        await expect(service.loginByWechat(dto)).rejects.toThrow(
          ConflictException,
        );
        expect(prisma.user.delete).not.toHaveBeenCalled();
      },
    );

    it('preserves an existing unionid when WeChat omits it during relinking', async () => {
      wechatService.code2session.mockResolvedValue({
        openid: 'new-openid',
        session_key: 'sk-1',
        unionid: undefined,
      });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000006');
      const existingUser = {
        id: 8,
        openid: 'old-openid',
        unionid: 'existing-unionid',
        phone: '13800000006',
        userType: 2,
        nickname: 'Existing Team',
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([existingUser]);
      prisma.user.update.mockResolvedValue({
        ...existingUser,
        openid: 'new-openid',
        isActive: true,
      });

      await service.loginByWechat(dto);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 8 },
        data: { openid: 'new-openid' },
      });
    });

    it('preserves a duplicate unionid when WeChat omits it during recovery', async () => {
      wechatService.code2session.mockResolvedValue({
        openid: 'new-openid',
        session_key: 'sk-1',
        unionid: undefined,
      });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000006');
      const canonicalUser = {
        id: 8,
        openid: 'old-openid',
        unionid: null,
        phone: '13800000006',
        password: 'hashed-password',
        userType: 1,
        nickname: 'Existing Player',
        avatarUrl: null,
        isActive: true,
      };
      const duplicateUser = {
        id: 9,
        openid: 'new-openid',
        unionid: 'existing-unionid',
        phone: '13800000006',
        password: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
        incognitoView: false,
        profileViewsSeenAt: null,
      };
      prisma.user.findUnique.mockResolvedValue(duplicateUser);
      prisma.user.findMany.mockResolvedValue([canonicalUser, duplicateUser]);
      prisma.user.update.mockResolvedValue({
        ...canonicalUser,
        openid: 'new-openid',
        unionid: 'existing-unionid',
        isActive: true,
      });

      const result = await service.loginByWechat(dto);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 9 } });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 8 },
        data: { openid: 'new-openid', unionid: 'existing-unionid' },
      });
      expect(result.userId).toBe(8);
    });

    it('rejects a verified phone shared by multiple users', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000007');
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([
        { id: 9, isActive: true },
        { id: 10, isActive: true },
      ]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ConflictException,
      );

      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('rejects when openid and verified phone belong to different users', async () => {
      wechatService.code2session.mockResolvedValue({
        openid: 'openid-1',
        session_key: 'sk-1',
        unionid: undefined,
      });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000008');
      prisma.user.findUnique.mockResolvedValue({
        id: 11,
        openid: 'openid-1',
        phone: '13800000009',
        unionid: null,
        isActive: true,
      });
      prisma.user.findMany.mockResolvedValue([
        {
          id: 12,
          openid: 'other-openid',
          phone: '13800000008',
          unionid: null,
          isActive: true,
        },
      ]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ConflictException,
      );

      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('rejects when unionid and verified phone belong to different users', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000010');
      prisma.user.findUnique.mockImplementation(({ where }) =>
        Promise.resolve(
          'unionid' in where
            ? { id: 14, unionid: 'uid-1', phone: '13800000011', isActive: true }
            : null,
        ),
      );
      prisma.user.findMany.mockResolvedValue([
        {
          id: 13,
          openid: 'old-openid',
          phone: '13800000010',
          unionid: null,
          isActive: true,
        },
      ]);

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        ConflictException,
      );

      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it.each(['P2002', 'P2034'])(
      'maps Prisma identity race %s to a conflict',
      async (code) => {
        wechatService.code2session.mockResolvedValue(sessionResult);
        wechatService.getPhoneNumberByCode.mockResolvedValue('13800000012');
        prisma.$transaction.mockRejectedValue(
          Object.assign(new Error('Identity changed concurrently'), { code }),
        );

        await expect(service.loginByWechat(dto)).rejects.toThrow(
          ConflictException,
        );
      },
    );

    it('falls back to legacy encrypted phone data', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.decryptPhone.mockReturnValue('13800000003');
      prisma.user.findUnique.mockResolvedValue({
        id: 4,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000003',
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      });

      await service.loginByWechat(legacyDto);

      expect(wechatService.getPhoneNumberByCode).not.toHaveBeenCalled();
      expect(wechatService.decryptPhone).toHaveBeenCalledWith(
        'sk-1',
        'enc',
        'iv123',
      );
    });

    it('handles legacy phone decryption failure gracefully', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.decryptPhone.mockImplementation(() => {
        throw new Error('Decrypt failed');
      });
      prisma.user.findUnique.mockResolvedValue(null);
      const createdUser = {
        id: 4,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      };
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.loginByWechat(legacyDto);

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          openid: 'openid-1',
          unionid: 'uid-1',
          phone: null,
          userType: 0,
        },
      });
      expect(result.phone).toBeNull();
    });

    it('does not create a user when phone code exchange fails', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockRejectedValue(
        new Error('phone API failed'),
      );

      await expect(service.loginByWechat(dto)).rejects.toThrow(
        'phone API failed',
      );

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('uses legacy data when phone code exchange fails for a compatible client', async () => {
      wechatService.code2session.mockResolvedValue(sessionResult);
      wechatService.getPhoneNumberByCode.mockRejectedValue(
        new Error('phone API failed'),
      );
      wechatService.decryptPhone.mockReturnValue('13800000004');
      prisma.user.findUnique.mockResolvedValue({
        id: 6,
        openid: 'openid-1',
        unionid: 'uid-1',
        phone: '13800000004',
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      });

      await service.loginByWechat({ ...legacyDto, phoneCode: 'phone-code' });

      expect(wechatService.decryptPhone).toHaveBeenCalledWith(
        'sk-1',
        'enc',
        'iv123',
      );
    });

    it('stores null unionid when code2session returns no unionid', async () => {
      wechatService.code2session.mockResolvedValue({
        openid: 'openid-1',
        session_key: 'sk-1',
        unionid: undefined,
      });
      wechatService.decryptPhone.mockReturnValue(null);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: 5,
        openid: 'openid-1',
        unionid: null,
        phone: null,
        userType: 0,
        nickname: null,
        avatarUrl: null,
        isActive: true,
      });

      await service.loginByWechat(legacyDto);

      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ unionid: null }),
        }),
      );
    });
  });

  describe('loginByPhone', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      jwtService.sign.mockReturnValue('test-token');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
    });

    it('registers a new user when phone not found', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      const createdUser = {
        id: 11,
        openid: 'phone_13900000002',
        phone: '13900000002',
        userType: 0,
        nickname: null,
        avatarUrl: null,
        password: 'hashed-password',
        isActive: true,
      };
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.loginByPhone('13900000002', 'mypassword');

      expect(bcrypt.hash).toHaveBeenCalledWith('mypassword', 10);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          openid: 'phone_13900000002',
          phone: '13900000002',
          password: 'hashed-password',
          userType: 0,
        },
      });
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 11,
        roles: [],
        activeRole: null,
      });
      expect(result).toEqual({
        token: 'test-token',
        userId: 11,
        userType: 0,
        roles: [],
        nickname: null,
        avatarUrl: null,
        phone: '13900000002',
      });
    });

    it('returns token when existing user password matches', async () => {
      const existingUser = {
        id: 10,
        openid: 'phone_13900000001',
        phone: '13900000001',
        userType: 1,
        nickname: 'Dev',
        avatarUrl: null,
        password: 'hashed-password',
        isActive: true,
      };
      prisma.user.findMany.mockResolvedValue([existingUser]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.loginByPhone('13900000001', 'mypassword');

      expect(bcrypt.compare).toHaveBeenCalledWith(
        'mypassword',
        'hashed-password',
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 10,
        roles: [],
        activeRole: 'player',
      });
      expect(result).toEqual({
        token: 'test-token',
        userId: 10,
        userType: 1,
        roles: [],
        nickname: 'Dev',
        avatarUrl: null,
        phone: '13900000001',
      });
    });

    it('rejects a disabled account and does not sign a token (#149)', async () => {
      const disabledUser = {
        id: 10,
        openid: 'phone_13900000001',
        phone: '13900000001',
        userType: 1,
        nickname: 'Dev',
        avatarUrl: null,
        password: 'hashed-password',
        isActive: false,
      };
      prisma.user.findMany.mockResolvedValue([disabledUser]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(
        service.loginByPhone('13900000001', 'mypassword'),
      ).rejects.toThrow(ForbiddenException);
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('selects the sole matching password account when duplicate phone rows exist', async () => {
      const establishedUser = {
        id: 10,
        openid: 'old-app-openid',
        phone: '13900000001',
        userType: 1,
        nickname: 'Dev',
        avatarUrl: null,
        password: 'old-account-password',
        isActive: true,
      };
      prisma.user.findMany.mockResolvedValue([
        establishedUser,
        {
          id: 20,
          openid: 'new-app-openid',
          phone: '13900000001',
          userType: 0,
          nickname: null,
          avatarUrl: null,
          password: null,
        },
      ]);
      (bcrypt.compare as jest.Mock).mockImplementation((_password, hash) =>
        Promise.resolve(hash === 'old-account-password'),
      );

      const result = await service.loginByPhone('13900000001', 'mypassword');

      expect(bcrypt.compare).toHaveBeenCalledWith(
        'mypassword',
        'old-account-password',
      );
      expect(result).toEqual(
        expect.objectContaining({
          userId: 10,
          userType: 1,
          nickname: 'Dev',
        }),
      );
    });

    it('rejects when a password matches multiple duplicate accounts', async () => {
      prisma.user.findMany.mockResolvedValue([
        { id: 13, phone: '13900000004', password: 'hash-1' },
        { id: 14, phone: '13900000004', password: 'hash-2' },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(
        service.loginByPhone('13900000004', 'mypassword'),
      ).rejects.toThrow(ConflictException);
    });

    it('throws UnauthorizedException when existing user password does not match', async () => {
      const existingUser = {
        id: 10,
        phone: '13900000001',
        userType: 1,
        nickname: 'Dev',
        avatarUrl: null,
        password: 'hashed-password',
        isActive: true,
      };
      prisma.user.findMany.mockResolvedValue([existingUser]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.loginByPhone('13900000001', 'wrongpassword'),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.loginByPhone('13900000001', 'wrongpassword'),
      ).rejects.toThrow('手机号或密码错误');
    });

    it('rejects login for an existing passwordless account without writing a password (#144)', async () => {
      const existingUser = {
        id: 12,
        phone: '13900000003',
        userType: 1,
        nickname: 'WxUser',
        avatarUrl: null,
        password: null,
        isActive: true,
      };
      prisma.user.findMany.mockResolvedValue([existingUser]);

      await expect(
        service.loginByPhone('13900000003', 'newpassword'),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.loginByPhone('13900000003', 'newpassword'),
      ).rejects.toThrow('该账号未设置密码');

      // The core of the vulnerability: no password may be silently written and
      // no token may be issued for a passwordless account.
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('rejects duplicate phone users instead of selecting one', async () => {
      prisma.user.findMany.mockResolvedValue([
        { id: 13, phone: '13900000004' },
        { id: 14, phone: '13900000004' },
      ]);

      await expect(
        service.loginByPhone('13900000004', 'mypassword'),
      ).rejects.toThrow(ConflictException);

      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it.each(['P2002', 'P2034'])(
      'maps Prisma phone identity race %s to a conflict',
      async (code) => {
        prisma.$transaction.mockRejectedValue(
          Object.assign(new Error('Identity changed concurrently'), { code }),
        );

        await expect(
          service.loginByPhone('13900000005', 'mypassword'),
        ).rejects.toThrow(ConflictException);
      },
    );
  });

  describe('getProfile', () => {
    it('keeps each token role independent of the account last-active pointer', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 20, userType: 2, nickname: 'Account' });
      const player = await service.getProfile(20, 'player');
      const team = await service.getProfile(20, 'team');
      expect(player).toMatchObject({ activeRole: 'player', userType: 1 });
      expect(team).toMatchObject({ activeRole: 'team', userType: 2 });
    });
    it('returns user profile when found', async () => {
      const userProfile = {
        id: 20,
        phone: '13800000001',
        userType: 1,
        nickname: 'Player',
        avatarUrl: 'http://avatar.jpg',
        createdAt: new Date('2025-01-01'),
      };
      prisma.user.findUnique.mockResolvedValue(userProfile);

      const result = await service.getProfile(20);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 20 },
        select: {
          id: true,
          phone: true,
          userType: true,
          nickname: true,
          avatarUrl: true,
          createdAt: true,
        },
      });
      expect(result).toEqual({ ...userProfile, roles: [] });
    });

    it('throws UnauthorizedException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getProfile(999)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.getProfile(999)).rejects.toThrow('User not found');
    });
  });

  describe('setPassword', () => {
    const bcryptModule = jest.requireMock('bcryptjs') as {
      hash: jest.Mock;
      compare: jest.Mock;
    };

    it('sets the password when the phoneCode phone matches the bound phone', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 5,
        phone: '13800000000',
        isActive: true,
      });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13800000000');
      prisma.user.update.mockResolvedValue({ id: 5 });

      const result = await service.setPassword(5, 'fresh-code', 'newpass1');

      expect(wechatService.getPhoneNumberByCode).toHaveBeenCalledWith(
        'fresh-code',
      );
      expect(bcryptModule.hash).toHaveBeenCalledWith('newpass1', 10);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { password: 'hashed-password' },
      });
      expect(result).toEqual({ success: true });
    });

    it('rejects when the phoneCode phone does not match the bound phone', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 5,
        phone: '13800000000',
        isActive: true,
      });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13900000000');

      await expect(
        service.setPassword(5, 'attacker-code', 'newpass1'),
      ).rejects.toThrow('手机号与当前账号不一致');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('propagates the WeChat error when a replayed/invalid phoneCode fails to exchange', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 5,
        phone: '13800000000',
        isActive: true,
      });
      wechatService.getPhoneNumberByCode.mockRejectedValue(
        new Error('WeChat getPhoneNumber failed'),
      );

      await expect(
        service.setPassword(5, 'replayed-code', 'newpass1'),
      ).rejects.toThrow('WeChat getPhoneNumber failed');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('binds the verified phone for an account with no bound phone when free', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 5, phone: null });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13811112222');
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue({ id: 5 });

      const result = await service.setPassword(5, 'fresh-code', 'newpass1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { password: 'hashed-password', phone: '13811112222' },
      });
      expect(result).toEqual({ success: true });
    });

    it('rejects when the verified phone is already bound to another account', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 5, phone: null });
      wechatService.getPhoneNumberByCode.mockResolvedValue('13811112222');
      prisma.user.findFirst.mockResolvedValue({ id: 9 });

      await expect(
        service.setPassword(5, 'fresh-code', 'newpass1'),
      ).rejects.toThrow('该手机号已绑定其他账号，请联系管理员');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.setPassword(999, 'code', 'newpass1'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('deleteAccount', () => {
    beforeEach(() => {
      prisma.$transaction.mockImplementation((cb) => cb(prisma));
    });

    it('deletes the user, drops their conversation gates, and unlinks files', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue(null);
      prisma.fileRecord.findMany.mockResolvedValue([]);
      prisma.user.delete.mockResolvedValue({ id: 7 });

      const result = await service.deleteAccount(7);

      expect(prisma.conversationState.deleteMany).toHaveBeenCalledWith({
        where: {
          OR: [{ initiatorUserId: 7 }, { recipientUserId: 7 }],
        },
      });
      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 7 } });
      expect(result).toEqual({ success: true });
    });

    it('blocks deleting the last admin', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue({ userId: 7, role: 'admin' });
      prisma.fileRecord.findMany.mockResolvedValue([]);
      prisma.userRole.count.mockResolvedValue(1);

      await expect(service.deleteAccount(7)).rejects.toThrow(
        '不能注销最后一名管理员',
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('allows deleting an admin when other admins remain', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue({ userId: 7, role: 'admin' });
      prisma.fileRecord.findMany.mockResolvedValue([]);
      prisma.userRole.count.mockResolvedValue(2);
      prisma.user.delete.mockResolvedValue({ id: 7 });

      const result = await service.deleteAccount(7);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 7 } });
      expect(result).toEqual({ success: true });
    });

    it('throws UnauthorizedException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.deleteAccount(999)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('clears RESTRICT-guarded applications, memberships, and jobs before deleting the user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue(null);
      prisma.fileRecord.findMany.mockResolvedValue([]);
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 11 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 22 });
      prisma.user.delete.mockResolvedValue({ id: 7 });

      await service.deleteAccount(7);

      expect(prisma.application.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ playerId: 11 }, { teamId: 22 }] },
      });
      expect(prisma.teamMember.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ playerId: 11 }, { teamId: 22 }] },
      });
      expect(prisma.job.deleteMany).toHaveBeenCalledWith({
        where: { teamId: 22 },
      });

      const appOrder = prisma.application.deleteMany.mock.invocationCallOrder[0];
      const jobOrder = prisma.job.deleteMany.mock.invocationCallOrder[0];
      const userOrder = prisma.user.delete.mock.invocationCallOrder[0];
      expect(appOrder).toBeLessThan(jobOrder);
      expect(jobOrder).toBeLessThan(userOrder);
    });

    it('skips profile cleanup when the user has no player or team profile', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue(null);
      prisma.fileRecord.findMany.mockResolvedValue([]);
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.user.delete.mockResolvedValue({ id: 7 });

      await service.deleteAccount(7);

      expect(prisma.application.deleteMany).not.toHaveBeenCalled();
      expect(prisma.teamMember.deleteMany).not.toHaveBeenCalled();
      expect(prisma.job.deleteMany).not.toHaveBeenCalled();
      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 7 } });
    });

    it('unlinks personal upload bytes after commit, excluding shared assets', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.unlinkSync as jest.Mock).mockClear();
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue(null);
      prisma.fileRecord.findMany.mockResolvedValue([
        { fileUrl: '/uploads/avatars/me.png' },
      ]);
      prisma.user.delete.mockResolvedValue({ id: 7 });

      await service.deleteAccount(7);

      // Shared business assets (ad banners) must be excluded from the disk sweep.
      expect(prisma.fileRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 7,
            OR: [{ purpose: null }, { purpose: { notIn: ['ad_banner'] } }],
          }),
        }),
      );
      expect(fs.unlinkSync).toHaveBeenCalledTimes(1);
      expect((fs.unlinkSync as jest.Mock).mock.calls[0][0]).toContain(
        `avatars${path.sep}me.png`,
      );
    });

    it('does not fail deletion when a file unlink throws', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.unlinkSync as jest.Mock).mockImplementation(() => {
        throw new Error('EBUSY');
      });
      prisma.user.findUnique.mockResolvedValue({ id: 7, phone: '138' });
      prisma.userRole.findUnique.mockResolvedValue(null);
      prisma.fileRecord.findMany.mockResolvedValue([
        { fileUrl: '/uploads/avatars/me.png' },
      ]);
      prisma.user.delete.mockResolvedValue({ id: 7 });

      const result = await service.deleteAccount(7);

      expect(result).toEqual({ success: true });
      (fs.unlinkSync as jest.Mock).mockReset();
    });
  });

  describe('setUserType', () => {
    it('updates userType and returns new token', async () => {
      const existingUser = { id: 30, userType: 0 };
      prisma.user.findUnique.mockResolvedValue(existingUser);
      const updatedUser = { id: 30, userType: 1 };
      prisma.user.update.mockResolvedValue(updatedUser);
      prisma.userRole.findMany.mockResolvedValue([{ role: 'player' }]);

      const result = await service.setUserType(30, 1);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 30 },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 30 },
        data: { userType: 1 },
      });
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 30,
        roles: ['player'],
        activeRole: 'player',
      });
      expect(result).toEqual({
        token: 'test-token',
        userType: 1,
        roles: ['player'],
        activeRole: 'player',
      });
    });

    it('throws UnauthorizedException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.userRole.findMany.mockResolvedValue([{ role: 'player' }]);

      await expect(service.setUserType(999, 1)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('updateProfile', () => {
    it('updates nickname and avatarUrl', async () => {
      const existingUser = { id: 40 };
      prisma.user.findUnique.mockResolvedValue(existingUser);
      const updatedUser = {
        id: 40,
        nickname: 'NewName',
        phone: '13800000001',
        avatarUrl: 'http://new-avatar.jpg',
        userType: 1,
      };
      prisma.user.update.mockResolvedValue(updatedUser);

      const dto = { nickname: 'NewName', avatarUrl: 'http://new-avatar.jpg' };
      const result = await service.updateProfile(40, dto);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 40 },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 40 },
        data: { nickname: 'NewName', avatarUrl: 'http://new-avatar.jpg' },
        select: {
          id: true,
          nickname: true,
          phone: true,
          avatarUrl: true,
          userType: true,
        },
      });
      expect(result).toEqual(updatedUser);
    });

    it('updates only nickname when avatarUrl is undefined', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 41 });
      prisma.user.update.mockResolvedValue({
        id: 41,
        nickname: 'OnlyName',
        phone: null,
        avatarUrl: null,
        userType: 0,
        isActive: true,
      });

      await service.updateProfile(41, { nickname: 'OnlyName' });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 41 },
        data: { nickname: 'OnlyName' },
        select: {
          id: true,
          nickname: true,
          phone: true,
          avatarUrl: true,
          userType: true,
        },
      });
    });

    it('throws UnauthorizedException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProfile(999, { nickname: 'Test' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
