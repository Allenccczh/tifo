import { Module } from '@nestjs/common';
import { ContentSecurityModule } from '../content-security/content-security.module';
import { AgentController } from './agent.controller';
import { AgentService } from './agent.service';

@Module({
  imports: [ContentSecurityModule],
  controllers: [AgentController],
  providers: [AgentService],
})
export class AgentModule {}
