import 'reflect-metadata';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { Role } from '../../common/roles';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<
    Pick<
      AuthService,
      | 'loginByWechat'
      | 'loginByPhone'
      | 'getProfile'
      | 'setUserType'
      | 'updateProfile'
      | 'setPassword'
      | 'deleteAccount'
    >
  >;

  beforeEach(() => {
    authService = {
      loginByWechat: jest.fn(),
      loginByPhone: jest.fn(),
      getProfile: jest.fn(),
      setUserType: jest.fn(),
      updateProfile: jest.fn(),
      setPassword: jest.fn(),
      deleteAccount: jest.fn(),
    };

    controller = new AuthController(authService as unknown as AuthService);
  });

  describe('loginByWechat', () => {
    it('delegates to authService.loginByWechat with the dto', async () => {
      const dto = { code: 'wx-code', phoneCode: 'phone-code' };
      const expected = {
        token: 'tok',
        userId: 1,
        userType: 0,
        roles: [] as Role[],
        nickname: null,
        avatarUrl: null,
        phone: '13800000001',
      };
      authService.loginByWechat.mockResolvedValue(expected);

      const result = await controller.loginByWechat(dto);

      expect(authService.loginByWechat).toHaveBeenCalledWith(dto, false);
      expect(result).toEqual(expected);
    });
  });

  describe('loginByPhone', () => {
    it('passes the optional referrer to phone registration', async () => {
      const dto = { phone: '13900000001', password: 'secret123', referrerId: 7 };
      const expected = {
        token: 'tok',
        userId: 2,
        userType: 0,
        roles: [] as Role[],
        nickname: null,
        avatarUrl: null,
        phone: '13900000001',
      };
      authService.loginByPhone.mockResolvedValue(expected);

      const result = await controller.loginByPhone(dto);

      expect(authService.loginByPhone).toHaveBeenCalledWith(
        '13900000001',
        'secret123',
        7,
        false,
      );
      expect(result).toEqual(expected);
    });
  });

  describe('getProfile', () => {
    it('passes user.id to authService.getProfile', async () => {
      const profile = {
        id: 5,
        phone: '13800000001',
        userType: 1,
        nickname: 'Player',
        avatarUrl: null,
        createdAt: new Date('2025-01-01'),
        roles: ['player'] as Role[],
      };
      authService.getProfile.mockResolvedValue(profile);

      const result = await controller.getProfile({ id: 5 });

      expect(authService.getProfile).toHaveBeenCalledWith(5, undefined, false);
      expect(result).toEqual(profile);
    });
  });

  describe('setUserType', () => {
    it('passes user.id and dto.userType to authService.setUserType', async () => {
      const expected = {
        token: 'new-tok',
        userType: 1,
        roles: ['player'] as Role[],
        activeRole: 'player' as Role,
      };
      authService.setUserType.mockResolvedValue(expected);

      const result = await controller.setUserType({ id: 10 }, { userType: 1 });

      expect(authService.setUserType).toHaveBeenCalledWith(10, 1);
      expect(result).toEqual(expected);
    });
  });

  describe('updateProfile', () => {
    it('passes user.id and dto to authService.updateProfile', async () => {
      const dto = { nickname: 'NewName', avatarUrl: 'http://new.jpg' };
      const expected = {
        id: 15,
        nickname: 'NewName',
        phone: '13800000001',
        avatarUrl: 'http://new.jpg',
        userType: 1,
      };
      authService.updateProfile.mockResolvedValue(expected);

      const result = await controller.updateProfile({ id: 15 }, dto);

      expect(authService.updateProfile).toHaveBeenCalledWith(15, dto);
      expect(result).toEqual(expected);
    });
  });

  describe('setPassword', () => {
    it('passes user.id, phoneCode and password to authService.setPassword', async () => {
      const dto = { phoneCode: 'fresh-code', password: 'newpass1' };
      authService.setPassword.mockResolvedValue({ success: true });

      const result = await controller.setPassword({ id: 15 }, dto);

      expect(authService.setPassword).toHaveBeenCalledWith(
        15,
        'fresh-code',
        'newpass1',
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('deleteAccount', () => {
    it('passes user.id to authService.deleteAccount', async () => {
      authService.deleteAccount.mockResolvedValue({ success: true });

      const result = await controller.deleteAccount({ id: 15 });

      expect(authService.deleteAccount).toHaveBeenCalledWith(15);
      expect(result).toEqual({ success: true });
    });
  });
});
