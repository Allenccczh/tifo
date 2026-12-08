import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { WechatService } from './wechat.service';
import { JwtStrategy } from './jwt.strategy';
import { WechatModule } from '../../common/wechat/wechat.module';
import { jwtModuleOptions } from '../../config/secrets.config';

@Module({
  imports: [
    WechatModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync(jwtModuleOptions),
  ],
  controllers: [AuthController],
  providers: [AuthService, WechatService, JwtStrategy],
  exports: [AuthService, JwtStrategy, WechatService],
})
export class AuthModule {}
