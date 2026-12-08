import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerStorage,
  InjectThrottlerOptions,
} from '@nestjs/throttler';

class PhoneLoginThrottleError extends HttpException {
  constructor() {
    super('操作过于频繁，请稍后再试', HttpStatus.TOO_MANY_REQUESTS);
  }
}

/**
 * #144: `login/phone` is anonymous and, for a 6-char password, brute-forceable.
 * The global 100/min-per-IP limit is far too loose. This route-scoped guard
 * enforces its OWN, much stricter throttlers, independent of the global
 * ThrottlerModule config (so these tight limits never leak onto other routes):
 *
 * - per-IP: 5 attempts / minute - blocks phone-number enumeration (spraying
 *   many numbers from one source).
 * - per-phone: 5 attempts / 5 minutes - blocks distributed password
 *   brute-forcing of a single target, regardless of source IP.
 *
 * Applied via `@UseGuards`; the global ThrottlerGuard still runs on top, so
 * these only ever tighten the limit.
 */
@Injectable()
export class PhoneLoginThrottlerGuard extends ThrottlerGuard {
  constructor(
    // Injected but intentionally unused: the global ThrottlerModule options are
    // NOT applied here. This route enforces its OWN, stricter throttlers passed
    // to `super` below. The param exists only so Nest DI can construct the
    // guard (the parent constructor's first arg is the options provider); its
    // decorator resolves it explicitly since the interface type erases to
    // `Object` in metadata.
    @InjectThrottlerOptions() _options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
  ) {
    super(
      {
        throttlers: [
          { name: 'login-ip', ttl: 60_000, limit: 5 },
          { name: 'login-phone', ttl: 300_000, limit: 5 },
        ],
      },
      storageService,
      reflector,
    );
  }

  /**
   * Key the `login-phone` throttler on the submitted phone number so the limit
   * is per-target, not per-IP. The `login-ip` throttler keeps the default
   * IP-based key. A missing/invalid phone falls back to the IP-derived suffix
   * so a request is never left un-throttled.
   */
  protected generateKey(
    context: ExecutionContext,
    suffix: string,
    name: string,
  ): string {
    if (name === 'login-phone') {
      const req = context
        .switchToHttp()
        .getRequest<{ body?: { phone?: unknown } }>();
      const phone = req?.body?.phone;
      const key =
        typeof phone === 'string' && phone.length > 0
          ? `phone:${phone}`
          : suffix;
      return super.generateKey(context, key, name);
    }
    return super.generateKey(context, suffix, name);
  }

  /**
   * Rate limiting is disabled under `THROTTLE_DISABLED=1` so the shared-IP e2e
   * suite stays deterministic (many suites log in from loopback). The escape
   * hatch is gated on `NODE_ENV === 'test'` so it physically cannot disable
   * this P0 brute-force defense in dev or production, even if the env var leaks
   * into a deploy config. The dedicated throttle e2e clears it to prove the
   * limit triggers.
   */
  protected shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (
      process.env.NODE_ENV === 'test' &&
      process.env.THROTTLE_DISABLED === '1'
    ) {
      return Promise.resolve(true);
    }
    return super.shouldSkip(context);
  }

  protected throwThrottlingException(): Promise<void> {
    throw new PhoneLoginThrottleError();
  }
}
