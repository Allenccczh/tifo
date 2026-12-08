import { Module } from '@nestjs/common';
import { TeamController } from './team.controller';
import { TeamService } from './team.service';
import { DiscoveryController } from './discovery.controller';

@Module({
  controllers: [TeamController, DiscoveryController],
  providers: [TeamService],
  exports: [TeamService],
})
export class TeamModule {}
