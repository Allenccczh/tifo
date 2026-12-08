import * as Sentry from '@sentry/node';
import { APP_VERSION } from '../../generated/version';

let enabled = false;

/**
 * Initialise Sentry once at startup. No-ops gracefully when SENTRY_DSN is unset
 * so local/dev runs never fail or emit network traffic.
 */
export function initSentry(): boolean {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return false;

  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    release: APP_VERSION,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),
  });
  enabled = true;
  return true;
}

export function isSentryEnabled(): boolean {
  return enabled;
}

/** Report an exception to Sentry, tagging it with the request correlation id. */
export function captureException(error: unknown, requestId?: string): void {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    if (requestId) scope.setTag('request_id', requestId);
    Sentry.captureException(error);
  });
}
