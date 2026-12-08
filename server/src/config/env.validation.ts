/** Minimum accepted length for `JWT_SECRET` — anything shorter is brute-forceable. */
export const MIN_JWT_SECRET_LENGTH = 32;

/** `ENCRYPTION_KEY` is an AES-256 key: exactly 32 bytes, supplied as 64 hex chars. */
export const ENCRYPTION_KEY_BYTES = 32;
const ENCRYPTION_KEY_HEX_LENGTH = ENCRYPTION_KEY_BYTES * 2;
const HEX_PATTERN = new RegExp(`^[0-9a-fA-F]{${ENCRYPTION_KEY_HEX_LENGTH}}$`);

const read = (value: unknown): string =>
  typeof value === 'string' ? value : '';

function jwtSecretErrors(value: unknown): string[] {
  const secret = read(value);
  if (!secret.trim())
    return ['JWT_SECRET is required (there is no fallback secret)'];
  if (secret !== secret.trim())
    return ['JWT_SECRET must not have leading or trailing whitespace'];
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    return [
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters (got ${secret.length})`,
    ];
  }
  return [];
}

function encryptionKeyErrors(value: unknown): string[] {
  const key = read(value);
  if (!key.trim()) return ['ENCRYPTION_KEY is required'];
  if (key !== key.trim())
    return ['ENCRYPTION_KEY must not have leading or trailing whitespace'];
  if (!HEX_PATTERN.test(key)) {
    return [
      `ENCRYPTION_KEY must be a ${ENCRYPTION_KEY_BYTES}-byte hex string (${ENCRYPTION_KEY_HEX_LENGTH} hex chars)`,
    ];
  }
  return [];
}

function tencentCredentialErrors(env: Record<string, unknown>): string[] {
  const secretId = read(env.TENCENTCLOUD_SECRET_ID);
  const secretKey = read(env.TENCENTCLOUD_SECRET_KEY);
  const errors: string[] = [];
  if (secretId !== secretId.trim()) errors.push('TENCENTCLOUD_SECRET_ID must not have surrounding whitespace');
  if (secretKey !== secretKey.trim()) errors.push('TENCENTCLOUD_SECRET_KEY must not have surrounding whitespace');
  if (!!secretId !== !!secretKey) {
    errors.push('TENCENTCLOUD_SECRET_ID and TENCENTCLOUD_SECRET_KEY must be configured together');
  }
  if (env.NODE_ENV === 'production' && (!secretId || !secretKey)) {
    errors.push('Tencent Cloud FaceID credentials are required in production');
  }
  return errors;
}

/**
 * Boot-time secret validation wired into `ConfigModule.forRoot({ validate })`.
 * Throws before the app starts so a misconfigured deploy can never run with a
 * missing or weak secret. Messages never contain secret values.
 *
 * Padded values are rejected rather than trimmed: consumers read the raw env
 * value, so anything this function accepts must be usable as-is.
 */
export function validateEnv<T extends Record<string, unknown>>(env: T): T {
  const errors = [
    ...jwtSecretErrors(env.JWT_SECRET),
    ...encryptionKeyErrors(env.ENCRYPTION_KEY),
    ...tencentCredentialErrors(env),
  ];
  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }
  return env;
}
