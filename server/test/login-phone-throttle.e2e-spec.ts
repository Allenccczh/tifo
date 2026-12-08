import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { WsAdapter } from '@nestjs/platform-ws';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { globalValidationPipe } from '../src/common/pipes/validation.pipe';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * #144: proves the strict per-route throttler on POST /auth/login/phone
 * actually triggers (429), not merely that the decorator is present. Builds a
 * dedicated app with throttling ENABLED (createTestApp disables it to keep the
 * shared-IP suite deterministic).
 */
describe('login/phone rate limiting (e2e)', () => {
  let app: INestApplication;
  const phonePrefix = '1990000310'; // 1990000310N -> 11 digits

  beforeAll(async () => {
    delete process.env.THROTTLE_DISABLED;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    app.useWebSocketAdapter(new WsAdapter(app));
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(globalValidationPipe);
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { phone: { startsWith: phonePrefix } } });
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app
        .get(PrismaService)
        .user.deleteMany({ where: { phone: { startsWith: phonePrefix } } });
      await app.close();
    }
    // Restore the deterministic default for any later suites in the same run.
    process.env.THROTTLE_DISABLED = '1';
  });

  it('returns 429 after exceeding the per-IP attempt limit', async () => {
    const server = app.getHttpServer();
    // per-IP limit is 5/min. Fire enough distinct numbers to exhaust it
    // (distinct phones avoid the per-phone limit masking the per-IP one).
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await request(server)
        .post('/api/v1/auth/login/phone')
        .send({ phone: `${phonePrefix}${i}`, password: 'x123456' });
      statuses.push(res.status);
    }
    expect(statuses).toContain(429);
    // The 6th+ attempt from this IP must be blocked.
    expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
  }, 30000);

  it('returns 429 after exceeding the per-phone limit across distinct IPs', async () => {
    const server = app.getHttpServer();
    // Same phone, but each request from a distinct client IP (via
    // X-Forwarded-For + trust proxy) so the per-IP limit never fires. This
    // isolates the per-phone throttler (5/5min), asserting the 6th attempt on
    // one phone number is blocked regardless of source IP.
    const phone = `${phonePrefix}9`;
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await request(server)
        .post('/api/v1/auth/login/phone')
        .set('X-Forwarded-For', `203.0.113.${10 + i}`)
        .send({ phone, password: 'x123456' });
      statuses.push(res.status);
    }
    // First 5 pass the per-phone limit; the 6th must be blocked.
    expect(statuses.slice(0, 5).every((s) => s !== 429)).toBe(true);
    expect(statuses[5]).toBe(429);
  }, 30000);
});
