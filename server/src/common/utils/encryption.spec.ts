import { randomBytes } from 'crypto';
import { encrypt, decrypt } from './encryption';

function generateKey(): string {
  return randomBytes(32).toString('hex');
}

describe('encryption (AES-256-GCM)', () => {
  const key = generateKey();

  describe('encrypt/decrypt roundtrip', () => {
    it('handles a normal ASCII string', () => {
      const plain = 'hello world 123';
      expect(decrypt(encrypt(plain, key), key)).toBe(plain);
    });

    it('handles an empty string', () => {
      expect(decrypt(encrypt('', key), key)).toBe('');
    });

    it('handles Chinese characters', () => {
      const plain = '张三的身份证号码';
      expect(decrypt(encrypt(plain, key), key)).toBe(plain);
    });

    it('handles a numeric string', () => {
      const plain = '110101200001011234';
      expect(decrypt(encrypt(plain, key), key)).toBe(plain);
    });

    it('handles mixed unicode and special chars', () => {
      const plain = '🔐密码!@#$%^&*()_+';
      expect(decrypt(encrypt(plain, key), key)).toBe(plain);
    });
  });

  describe('ciphertext properties', () => {
    it('produces output different from the input', () => {
      const plain = 'hello world';
      const cipher = encrypt(plain, key);
      expect(cipher).not.toBe(plain);
    });

    it('produces different ciphertext on each call (random IV)', () => {
      const plain = 'same input';
      const a = encrypt(plain, key);
      const b = encrypt(plain, key);
      expect(a).not.toBe(b);
    });
  });

  describe('wrong key', () => {
    it('fails to decrypt with a different key', () => {
      const plain = 'secret data';
      const cipher = encrypt(plain, key);
      const wrongKey = generateKey();
      expect(() => decrypt(cipher, wrongKey)).toThrow();
    });
  });

  describe('invalid key length', () => {
    it('throws when key is too short', () => {
      expect(() => encrypt('x', 'abcd')).toThrow('ENCRYPTION_KEY must be a 32-byte hex string');
    });

    it('throws on decrypt with short key', () => {
      expect(() => decrypt('aabb', 'abcd')).toThrow('ENCRYPTION_KEY must be a 32-byte hex string');
    });
  });
});
