import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MIN_JWT_SECRET_LENGTH, validateEnv } from './env.validation';
import { getEncryptionKey, getJwtSecret } from './secrets.config';

const VALID_JWT_SECRET = 'x'.repeat(MIN_JWT_SECRET_LENGTH);
const VALID_ENCRYPTION_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const validEnv = {
  JWT_SECRET: VALID_JWT_SECRET,
  ENCRYPTION_KEY: VALID_ENCRYPTION_KEY,
};

describe('validateEnv', () => {
  it('accepts a strong secret and a 32-byte hex key', () => {
    expect(validateEnv({ ...validEnv })).toMatchObject(validEnv);
  });

  it('rejects padded secrets instead of silently trimming them', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        ENCRYPTION_KEY: ` ${VALID_ENCRYPTION_KEY}\n`,
      }),
    ).toThrow(/ENCRYPTION_KEY must not have leading or trailing whitespace/);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['whitespace only', '   '],
    ['too short', 'x'.repeat(MIN_JWT_SECRET_LENGTH - 1)],
  ])('rejects a %s JWT_SECRET', (_case, JWT_SECRET) => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('rejects JWT_SECRET whitespace explicitly', () => {
    expect(() =>
      validateEnv({ ...validEnv, JWT_SECRET: ` ${VALID_JWT_SECRET} ` }),
    ).toThrow(/JWT_SECRET must not have leading or trailing whitespace/);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['too short', '0123456789abcdef'],
    ['too long', `${VALID_ENCRYPTION_KEY}00`],
    ['not hex', 'z'.repeat(64)],
  ])('rejects a %s ENCRYPTION_KEY', (_case, ENCRYPTION_KEY) => {
    expect(() => validateEnv({ ...validEnv, ENCRYPTION_KEY })).toThrow(
      /ENCRYPTION_KEY/,
    );
  });

  it('rejects ENCRYPTION_KEY whitespace explicitly', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        ENCRYPTION_KEY: ` ${VALID_ENCRYPTION_KEY} `,
      }),
    ).toThrow(/ENCRYPTION_KEY must not have leading or trailing whitespace/);
  });

  it('reports every problem at once', () => {
    expect(() => validateEnv({})).toThrow(
      /JWT_SECRET[\s\S]*ENCRYPTION_KEY/,
    );
  });

  it('never echoes the secret value', () => {
    const secret = 'short-but-secret';
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: secret })).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining(secret),
      }) as Error,
    );
  });

  it('requires Tencent FaceID credentials together', () => {
    expect(() => validateEnv({ ...validEnv, TENCENTCLOUD_SECRET_ID: 'id' }))
      .toThrow(/must be configured together/);
  });

  it('requires Tencent FaceID credentials in production', () => {
    expect(() => validateEnv({ ...validEnv, NODE_ENV: 'production' }))
      .toThrow(/FaceID credentials are required/);
  });

  it('rejects whitespace around Tencent FaceID credentials', () => {
    expect(() => validateEnv({
      ...validEnv,
      TENCENTCLOUD_SECRET_ID: ' secret-id ',
      TENCENTCLOUD_SECRET_KEY: 'secret-key',
    })).toThrow(/TENCENTCLOUD_SECRET_ID must not have surrounding whitespace/);
  });
});

describe('boot', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  const boot = () =>
    ConfigModule.forRoot({ validate: validateEnv, ignoreEnvFile: true });

  it('fails when JWT_SECRET is missing', async () => {
    delete process.env.JWT_SECRET;
    process.env.ENCRYPTION_KEY = VALID_ENCRYPTION_KEY;

    await expect(boot()).rejects.toThrow(/JWT_SECRET is required/);
  });

  it('fails when JWT_SECRET is too weak', async () => {
    process.env.JWT_SECRET = 'too-short';
    process.env.ENCRYPTION_KEY = VALID_ENCRYPTION_KEY;

    await expect(boot()).rejects.toThrow(
      new RegExp(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH}`),
    );
  });

  it('fails when ENCRYPTION_KEY is not a 32-byte hex string', async () => {
    process.env.JWT_SECRET = VALID_JWT_SECRET;
    process.env.ENCRYPTION_KEY = 'not-a-32-byte-hex-key';

    await expect(boot()).rejects.toThrow(/ENCRYPTION_KEY must be a 32-byte/);
  });

  it('starts when both secrets are valid', async () => {
    process.env.JWT_SECRET = VALID_JWT_SECRET;
    process.env.ENCRYPTION_KEY = VALID_ENCRYPTION_KEY;

    await expect(boot()).resolves.toBeDefined();
  });

  // A padded key passes a naive check but Node's hex decoder stops at the first
  // invalid char, so it must never reach encrypt/decrypt.
  it('fails when a secret carries stray whitespace', async () => {
    process.env.JWT_SECRET = VALID_JWT_SECRET;
    process.env.ENCRYPTION_KEY = ` ${VALID_ENCRYPTION_KEY}`;

    await expect(boot()).rejects.toThrow(
      /ENCRYPTION_KEY must not have leading or trailing whitespace/,
    );
  });

  it('exposes the validated secrets to consumers', async () => {
    process.env.JWT_SECRET = VALID_JWT_SECRET;
    process.env.ENCRYPTION_KEY = VALID_ENCRYPTION_KEY;

    const moduleRef = await Test.createTestingModule({
      imports: [await boot()],
    }).compile();
    const config = moduleRef.get(ConfigService);

    expect(getJwtSecret(config)).toBe(VALID_JWT_SECRET);
    expect(getEncryptionKey(config)).toBe(VALID_ENCRYPTION_KEY);
  });

  // Guards the real wiring: process.env overrides any local `.env`, so this stays
  // deterministic and turns red if `validate` is ever dropped from AppModule.
  it('refuses to assemble AppModule with a weak JWT_SECRET', async () => {
    process.env.JWT_SECRET = 'too-short';
    process.env.ENCRYPTION_KEY = VALID_ENCRYPTION_KEY;

    await expect(
      jest.isolateModulesAsync(async () => {
        const { AppModule } = await import('../app.module');
        await Test.createTestingModule({ imports: [AppModule] }).compile();
      }),
    ).rejects.toThrow(
      new RegExp(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH}`),
    );
  });
});
