# Server common infrastructure

This module group contains the shared request pipeline and framework helpers used by every server module.

## Quick reference

- Decorators: `decorators/`
- Guards: `guards/`
- Filters: `filters/`
- Interceptors: `interceptors/`
- Pipes: `pipes/`
- Shared types and utils: `types/`, `utils/`

## Key concepts

- `Public()` marks the narrow anonymous whitelist used by `JwtAuthGuard`.
- `OptionalJwtAuthGuard` resolves a valid bearer token on public routes that need owner-aware access checks; missing/invalid tokens remain anonymous. Currently applied only to team detail.
- `ResponseInterceptor` shapes successful responses into the shared envelope.
- `AllExceptionsFilter` shapes every failure (HTTP and unhandled) into the same envelope pattern, logs 5xx via pino, and reports them to Sentry.
- Shared infrastructure defines the request contract that app services rely on.
