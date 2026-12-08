import { Module } from '@nestjs/common';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './application.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { TeamMemberModule } from '../team-member/team-member.module';

@Module({
  imports: [PrismaModule, TeamMemberModule],
  controllers: [ApplicationController],
  providers: [ApplicationService],
  exports: [ApplicationService],
})
export class ApplicationModule {}
