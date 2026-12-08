import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator';
import { CurrentUser } from './common/decorators/current-user.decorator';
import { PrismaService } from './prisma/prisma.service';
import { APP_VERSION, BUILD_TIME } from './generated/version';

@Controller()
export class AppController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get('status')
  status() {
    return {
      code: 0,
      message: 'ok',
      data: { status: 'healthy', version: APP_VERSION, buildTime: BUILD_TIME },
    };
  }

  @Public()
  @Get('health')
  async health() {
    const start = Date.now();
    let dbStatus = 'healthy';
    let dbLatency = 0;
    try {
      const dbStart = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatency = Date.now() - dbStart;
    } catch {
      dbStatus = 'unhealthy';
    }
    return {
      status: dbStatus === 'healthy' ? 'healthy' : 'degraded',
      version: APP_VERSION,
      buildTime: BUILD_TIME,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: { status: dbStatus, latencyMs: dbLatency },
      memory: process.memoryUsage(),
      nodeVersion: process.version,
      totalLatencyMs: Date.now() - start,
    };
  }

  @Get('whoami')
  async whoami(@CurrentUser() user: { id: number }) {
    const u = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        openid: true,
        phone: true,
        userType: true,
        nickname: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return u;
  }
}
