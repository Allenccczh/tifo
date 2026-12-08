import { Module } from '@nestjs/common';
import { PlayerController } from './player.controller';
import { PlayerService } from './player.service';
import { PlayerIdentityVerificationService } from './player-identity-verification.service';
import { TencentIdentityVerificationService } from './tencent-identity-verification.service';

@Module({
  controllers: [PlayerController],
  providers: [PlayerService, PlayerIdentityVerificationService, TencentIdentityVerificationService],
  exports: [PlayerService],
})
export class PlayerModule {}
