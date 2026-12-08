import { Module } from '@nestjs/common';
import { WechatAccessTokenService } from './wechat-access-token.service';

@Module({
  providers: [WechatAccessTokenService],
  exports: [WechatAccessTokenService],
})
export class WechatModule {}
