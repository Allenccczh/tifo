import { Controller, Post, Get, Headers, Put, Delete, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { WechatLoginDto } from './dto/wechat-login.dto';
import { SetUserTypeDto } from './dto/set-user-type.dto';
import { SetActiveRoleDto } from './dto/set-active-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { PhoneLoginDto } from './dto/phone-login.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PhoneLoginThrottlerGuard } from './guards/phone-login-throttler.guard';
import { AGENT_CLIENT_HEADER, type Role } from '../../common/roles';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('login/wechat')
  loginByWechat(@Body() dto: WechatLoginDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.authService.loginByWechat(dto, supported === '1');
  }

  @Public()
  @UseGuards(PhoneLoginThrottlerGuard)
  @Post('login/phone')
  loginByPhone(@Body() dto: PhoneLoginDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.authService.loginByPhone(dto.phone, dto.password, dto.referrerId, supported === '1');
  }

  @Get('profile')
  getProfile(@CurrentUser() user: { id: number; activeRole?: Role | null }, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.authService.getProfile(user.id, user.activeRole, supported === '1');
  }

  @Post('activity')
  recordActivity(@CurrentUser() user: { id: number }) {
    return this.authService.recordActivity(user.id);
  }

  @Put('active-role')
  setActiveRole(
    @CurrentUser() user: { id: number },
    @Body() dto: SetActiveRoleDto,
    @Headers(AGENT_CLIENT_HEADER) supported?: string,
  ) {
    return this.authService.setActiveRole(user.id, dto.role, supported === '1');
  }

  // Deprecated alias kept for one release; takes a numeric userType.
  @Put('user-type')
  setUserType(
    @CurrentUser() user: { id: number },
    @Body() dto: SetUserTypeDto,
  ) {
    return this.authService.setUserType(user.id, dto.userType);
  }

  @Put('profile')
  updateProfile(
    @CurrentUser() user: { id: number },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, dto);
  }

  @Put('password')
  setPassword(
    @CurrentUser() user: { id: number },
    @Body() dto: SetPasswordDto,
  ) {
    return this.authService.setPassword(user.id, dto.phoneCode, dto.password);
  }

  @Delete('account')
  deleteAccount(@CurrentUser() user: { id: number }) {
    return this.authService.deleteAccount(user.id);
  }

  @Public()
  @Get('users/:id/roles')
  getUserRoles(@Param('id', ParseIntPipe) id: number) {
    return this.authService.getUserRoles(id);
  }
}
