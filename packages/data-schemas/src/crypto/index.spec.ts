import { encrypt, decrypt, encryptV2, decryptV2, encryptV3, decryptV3 } from './index';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_IV = '0123456789abcdef0123456789abcdef';

describe('crypto helpers lazy CREDS_KEY / CREDS_IV loading', () => {
  const originalKey = process.env.CREDS_KEY;
  const originalIv = process.env.CREDS_IV;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.CREDS_KEY;
    } else {
      process.env.CREDS_KEY = originalKey;
    }
    if (originalIv === undefined) {
      delete process.env.CREDS_IV;
    } else {
      process.env.CREDS_IV = originalIv;
    }
  });

  it('reads CREDS_KEY and CREDS_IV dynamically even when populated after module import', async () => {
    delete process.env.CREDS_KEY;
    delete process.env.CREDS_IV;

    await expect(encrypt('secret')).rejects.toThrow('CREDS_KEY environment variable is not set');

    process.env.CREDS_KEY = TEST_KEY;
    await expect(encrypt('secret')).rejects.toThrow('CREDS_IV environment variable is not set');

    process.env.CREDS_IV = TEST_IV;

    const cipherV1 = await encrypt('{"apiKey":"test-key"}');
    await expect(decrypt(cipherV1)).resolves.toBe('{"apiKey":"test-key"}');

    const cipherV2 = await encryptV2('token-v2');
    await expect(decryptV2(cipherV2)).resolves.toBe('token-v2');

    const cipherV3 = encryptV3('secret-v3');
    expect(decryptV3(cipherV3)).toBe('secret-v3');
  });

  it('throws a clear error when CREDS_KEY is not valid hex or wrong length for v3', async () => {
    process.env.CREDS_KEY = 'not-hex';
    process.env.CREDS_IV = TEST_IV;

    await expect(encrypt('secret')).rejects.toThrow(
      'CREDS_KEY environment variable must be a valid hex string',
    );

    process.env.CREDS_KEY = '0123456789abcdef';
    expect(() => encryptV3('secret')).toThrow('Invalid key length: expected 32 bytes, got 8 bytes');
  });
});
