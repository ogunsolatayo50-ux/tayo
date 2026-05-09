import { EncryptionService } from './encryption.service';

describe('EncryptionService', () => {
  let service: EncryptionService;

  beforeEach(() => {
    service = new EncryptionService();
    // 32-byte key encoded as base64 (required by AES-256-GCM)
    process.env.ENCRYPTION_MASTER_KEY = Buffer.alloc(32, 0xab).toString(
      'base64',
    );
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    delete process.env.ENCRYPTION_MASTER_KEY;
  });

  describe('generateIdentityKeyPair', () => {
    it('returns a key pair with publicKey and privateKey', () => {
      const kp = service.generateIdentityKeyPair();
      expect(kp.publicKey).toBeTruthy();
      expect(kp.privateKey).toBeTruthy();
      expect(typeof kp.publicKey).toBe('string');
      expect(typeof kp.privateKey).toBe('string');
    });

    it('generates different keys each call', () => {
      const kp1 = service.generateIdentityKeyPair();
      const kp2 = service.generateIdentityKeyPair();
      expect(kp1.privateKey).not.toBe(kp2.privateKey);
    });
  });

  describe('encryptMessage / decryptMessage', () => {
    it('round-trips a plaintext message', () => {
      const kp = service.generateIdentityKeyPair();
      const key = service.deriveSessionKey(
        kp.privateKey,
        kp.publicKey,
        'test-context',
      );
      const plaintext = 'Hello, Babble!';
      const payload = service.encryptMessage(plaintext, key);

      expect(payload.ciphertext).toBeTruthy();
      expect(payload.iv).toBeTruthy();
      expect(payload.tag).toBeTruthy();

      const decrypted = service.decryptMessage(payload, key);
      expect(decrypted).toBe(plaintext);
    });

    it('produces different ciphertext for same plaintext (random IV)', () => {
      const kp = service.generateIdentityKeyPair();
      const key = service.deriveSessionKey(kp.privateKey, kp.publicKey, 'test');
      const p1 = service.encryptMessage('same', key);
      const p2 = service.encryptMessage('same', key);
      expect(p1.iv).not.toBe(p2.iv);
      expect(p1.ciphertext).not.toBe(p2.ciphertext);
    });

    it('throws on tampered ciphertext', () => {
      const kp = service.generateIdentityKeyPair();
      const key = service.deriveSessionKey(kp.privateKey, kp.publicKey, 'test');
      const payload = service.encryptMessage('secret', key);
      payload.ciphertext = Buffer.from('tampered').toString('base64');
      expect(() => service.decryptMessage(payload, key)).toThrow();
    });
  });

  describe('encryptField / decryptField', () => {
    it('encrypts and decrypts a field value', () => {
      const value = 'sensitive-data';
      const enc = service.encryptField(value);
      expect(enc).toContain(':');
      const dec = service.decryptField(enc);
      expect(dec).toBe(value);
    });

    it('returns unmodified value if not encrypted format', () => {
      const plain = 'plaintext';
      expect(service.decryptField(plain)).toBe(plain);
    });
  });

  describe('generateGroupKey', () => {
    it('returns a 32-byte base64 string', () => {
      const key = service.generateGroupKey();
      const buf = Buffer.from(key, 'base64');
      expect(buf.length).toBe(32);
    });
  });

  describe('encryptPrivateKeyBackup / decryptPrivateKeyBackup', () => {
    it('round-trips a private key backup', () => {
      const privateKey = 'my-private-key-material';
      const password = 'strong-password-123';
      const backup = service.encryptPrivateKeyBackup(privateKey, password);

      expect(backup.kdf).toBe('scrypt');
      expect(backup.version).toBe(1);
      expect(backup.salt).toBeTruthy();

      const recovered = service.decryptPrivateKeyBackup(
        backup.encrypted,
        backup.salt,
        password,
      );
      expect(recovered).toBe(privateKey);
    });

    it('fails to decrypt with wrong password', () => {
      const backup = service.encryptPrivateKeyBackup('key', 'correct-password');
      expect(() =>
        service.decryptPrivateKeyBackup(
          backup.encrypted,
          backup.salt,
          'wrong-password',
        ),
      ).toThrow();
    });
  });
});
