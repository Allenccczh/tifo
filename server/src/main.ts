// Sentry must initialise before any other import — keep this first.
import { sentryEnabled } from './instrument';
import { NestFactory } from '@nestjs/core';
import { Logger as NestLogger } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { WsAdapter } from '@nestjs/platform-ws';
import { AppModule } from './app.module';
import { globalValidationPipe } from './common/pipes/validation.pipe';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import * as os from 'os';

function getLocalIP(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('172.')) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  // Behind nginx (one proxy hop that sets X-Forwarded-For). Trust exactly one
  // hop so `req.ip` is the real client IP, not nginx's - the phone-login
  // rate limiter (#144) keys on it. Trusting only 1 hop means a client-sent
  // X-Forwarded-For cannot spoof the address.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.NODE_ENV === 'production'
      ? process.env.ALLOWED_ORIGINS?.split(',') ?? false
      : true,
    credentials: true,
  });
  app.useGlobalPipes(globalValidationPipe);
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useWebSocketAdapter(new WsAdapter(app));

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');

  const localIP = getLocalIP();
  const logger = new NestLogger('Bootstrap');
  logger.log(`Server running on http://localhost:${port}/api/v1`);
  logger.log(`LAN access:    http://${localIP}:${port}/api/v1`);
  logger.log(`Sentry error tracking: ${sentryEnabled ? 'enabled' : 'disabled (no SENTRY_DSN)'}`);
}

bootstrap().catch((error: unknown) => {
  // Boot-time config failures (e.g. missing/weak JWT_SECRET) must stop the process,
  // not leave a half-started server behind.
  new NestLogger('Bootstrap').error(
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
