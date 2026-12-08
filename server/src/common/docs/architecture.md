# Server common infrastructure architecture

## Overview

The `server/src/common/` layer defines the request pipeline and metadata conventions shared by every backend module.

## Request pipeline

- `decorators/public.decorator.ts` defines the `isPublic` metadata flag.
- `guards/jwt.guard.ts` reads that flag through Nest's `Reflector` and enforces JWT auth by default.
- `guards/roles.guard.ts` applies role-based restrictions after authentication.
- `pipes/validation.pipe.ts` normalizes DTO validation behavior before controller logic runs.
- `interceptors/response.interceptor.ts` wraps successful responses into `{ code: 0, message: 'success', data }`.
- `filters/http-exception.filter.ts` wraps HTTP errors into the same envelope shape with `data: null`.

## Shared conventions

- Controllers and services can assume a normalized envelope contract because success and failure formatting are centralized.
- Public endpoints are opt-in and should be rare.
- Query parsing helpers in `utils/` support the app's comma-separated query serialization pattern.

## Integration points

- `server/src/app.module.ts` installs the guards globally through `APP_GUARD`.
- `server/src/main.ts` installs the validation pipe, response interceptor, and exception filter globally.
- App-side request behavior in `app/src/utils/request.ts` depends on this envelope and auth model staying stable.