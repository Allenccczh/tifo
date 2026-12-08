import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ServeStaticModule } from '@nestjs/serve-static';
import { APP_GUARD } from '@nestjs/core';
import { join } from 'path';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { DictModule } from './modules/dict/dict.module';
import { FileModule } from './modules/file/file.module';
import { StatusCardModule } from './modules/status-card/status-card.module';
import { PlayerModule } from './modules/player/player.module';
import { AgentModule } from './modules/agent/agent.module';
import { TeamModule } from './modules/team/team.module';
import { ChatModule } from './modules/chat/chat.module';
import { AdminModule } from './modules/admin/admin.module';
import { MatchModule } from './modules/match/match.module';
import { JobModule } from './modules/job/job.module';
import { ApplicationModule } from './modules/application/application.module';
import { TeamMemberModule } from './modules/team-member/team-member.module';
import { ProfileViewModule } from './modules/profile-view/profile-view.module';
import { ProfileReviewModule } from './modules/profile-review/profile-review.module';
import { AdBannerModule } from './modules/ad-banner/ad-banner.module';
import { FavoriteModule } from './modules/favorite/favorite.module';
import { CompetitionSuggestionModule } from './modules/competition-suggestion/competition-suggestion.module';
import { ContentSecurityModule } from './modules/content-security/content-security.module';
import { ReferralModule } from './modules/referral/referral.module';
import { JwtAuthGuard } from './common/guards/jwt.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { loggerConfig } from './common/logger/logger.config';
import { validateEnv } from './config/env.validation';
import { jwtModuleOptions } from './config/secrets.config';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    LoggerModule.forRoot(loggerConfig),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'global', ttl: 60000, limit: 100 }],
    }),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync(jwtModuleOptions),
    ServeStaticModule.forRoot(
      {
        rootPath: join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'runtime/uploads'),
        serveRoot: '/uploads',
      },
      {
        rootPath: join(__dirname, '..', '..', 'public'),
        serveRoot: '/static',
      },
      {
        rootPath: join(__dirname, '..', '..', 'public', 'admin'),
        serveRoot: '/admin',
      },
    ),
    PrismaModule,
    ContentSecurityModule,
    AuthModule,
    DictModule,
    FileModule,
    StatusCardModule,
    PlayerModule,
    TeamModule,
    AgentModule,
    ChatModule,
    AdminModule,
    MatchModule,
    JobModule,
    ApplicationModule,
    TeamMemberModule,
    ProfileViewModule,
    ProfileReviewModule,
    AdBannerModule,
    FavoriteModule,
    CompetitionSuggestionModule,
    ReferralModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
