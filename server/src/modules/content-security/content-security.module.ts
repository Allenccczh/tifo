import { Global, Module } from '@nestjs/common';
import { WechatModule } from '../../common/wechat/wechat.module';
import { ContentSecurityService } from './content-security.service';

/**
 * Global so any module can inject {@link ContentSecurityService} to screen UGC
 * before persisting, without re-importing this module everywhere.
 */
@Global()
@Module({
  imports: [WechatModule],
  providers: [ContentSecurityService],
  exports: [ContentSecurityService],
})
export class ContentSecurityModule {}
