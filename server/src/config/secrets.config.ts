import { ConfigService } from '@nestjs/config';
import type { JwtModuleAsyncOptions } from '@nestjs/jwt';

/**
 * Single access point for the JWT secret. `getOrThrow` keeps the failure loud if
 * boot validation is ever bypassed — there is deliberately no default value.
 */
export const getJwtSecret = (config: ConfigService): string =>
  config.getOrThrow<string>('JWT_SECRET');

/** Single access point for the AES-256 key used by field-level PII encryption. */
export const getEncryptionKey = (config: ConfigService): string =>
  config.getOrThrow<string>('ENCRYPTION_KEY');

/** Shared `JwtModule.registerAsync` options for every module that signs or verifies tokens. */
export const jwtModuleOptions: JwtModuleAsyncOptions = {
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    secret: getJwtSecret(config),
    signOptions: {
      expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as any,
    },
  }),
};
