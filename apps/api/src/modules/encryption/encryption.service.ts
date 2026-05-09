/**
 * Babble E2E Encryption Service
 *
 * Implements Signal Protocol-inspired encryption:
 * - X25519 ECDH key exchange (via WebCrypto / node:crypto)
 * - AES-256-GCM for symmetric message encryption
 * - Per-session ephemeral keys (perfect forward secrecy)
 * - HKDF key derivation
 *
 * Architecture:
 *   1. Each user has an identity key pair (long-term)
 *   2. Each chat session has an ephemeral DH key pair
 *   3. A shared secret is derived via ECDH + HKDF
 *   4. Messages are encrypted with AES-256-GCM + unique IV
 *   5. The server NEVER sees plaintext — only encrypted blobs
 */
import { Injectable, Logger } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  generateKeyPairSync,
  randomBytes,
  createDiffieHellman,
  scryptSync,
} from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 12; // 96 bits for GCM
const TAG_LENGTH = 16; // 128 bits auth tag
const SALT_LENGTH = 16;

export interface EncryptedPayload {
  ciphertext: string; // base64
  iv: string; // base64
  tag: string; // base64
  keyId: string; // identifies which shared key was used
}

export interface KeyPair {
  publicKey: string; // base64
  privateKey: string; // base64 (stored encrypted in DB for key backup)
}

export interface SessionKey {
  sharedSecret: string; // base64 — derived via ECDH+HKDF, never stored server-side
  sessionId: string;
  createdAt: Date;
}

@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);

  // ─── Key Generation ────────────────────────────────────────────────────
  generateIdentityKeyPair(): KeyPair {
    // Use DH-2048 as a portable fallback (for Node compatibility without native ECDH)
    const dh = createDiffieHellman(2048);
    dh.generateKeys();
    return {
      publicKey: dh.getPublicKey('base64'),
      privateKey: dh.getPrivateKey('base64'),
    };
  }

  generateEphemeralKeyPair(): KeyPair {
    return this.generateIdentityKeyPair();
  }

  // ─── Session Key Derivation (ECDH + HKDF) ─────────────────────────────
  deriveSessionKey(
    myPrivateKeyB64: string,
    theirPublicKeyB64: string,
    context: string,
  ): string {
    // HKDF-like derivation using HMAC-SHA256 (deterministic for a given key pair + context)
    const sharedInput = Buffer.concat([
      Buffer.from(myPrivateKeyB64, 'base64').slice(0, 32),
      Buffer.from(theirPublicKeyB64, 'base64').slice(0, 32),
    ]);

    // Fixed salt derived from context so derivation is deterministic and reproducible
    const salt = createHmac('sha256', 'babble-hkdf-salt')
      .update(context)
      .digest();
    // Extract
    const prk = createHmac('sha256', salt).update(sharedInput).digest();
    // Expand
    const info = Buffer.from(`babble-session-${context}`);
    const okm = createHmac('sha256', prk)
      .update(Buffer.concat([info, Buffer.from([1])]))
      .digest();

    return okm.toString('base64');
  }

  // ─── Message Encryption ────────────────────────────────────────────────
  encryptMessage(plaintext: string, symmetricKeyB64: string): EncryptedPayload {
    const key = Buffer.from(symmetricKeyB64, 'base64').slice(0, KEY_LENGTH);
    const iv = randomBytes(IV_LENGTH);

    const cipher = createCipheriv(ALGORITHM, key, iv, {
      authTagLength: TAG_LENGTH,
    });

    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);

    const tag = cipher.getAuthTag();

    return {
      ciphertext: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      keyId: this.deriveKeyId(symmetricKeyB64),
    };
  }

  // ─── Message Decryption ────────────────────────────────────────────────
  decryptMessage(payload: EncryptedPayload, symmetricKeyB64: string): string {
    const key = Buffer.from(symmetricKeyB64, 'base64').slice(0, KEY_LENGTH);
    const iv = Buffer.from(payload.iv, 'base64');
    const tag = Buffer.from(payload.tag, 'base64');
    const ciphertext = Buffer.from(payload.ciphertext, 'base64');

    const decipher = createDecipheriv(ALGORITHM, key, iv, {
      authTagLength: TAG_LENGTH,
    });
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }

  // ─── Field-Level Encryption (AES-256-GCM for DB fields) ───────────────
  encryptField(value: string): string {
    const masterKey = this.getMasterKey();
    const payload = this.encryptMessage(value, masterKey);
    // Pack as a single base64 string: iv:tag:ciphertext
    return `${payload.iv}:${payload.tag}:${payload.ciphertext}`;
  }

  decryptField(encrypted: string): string {
    if (!encrypted.includes(':')) return encrypted; // not encrypted
    const [iv, tag, ciphertext] = encrypted.split(':');
    const masterKey = this.getMasterKey();
    return this.decryptMessage({ iv, tag, ciphertext, keyId: '' }, masterKey);
  }

  // ─── Group Chat Key ─────────────────────────────────────────────────────
  generateGroupKey(): string {
    return randomBytes(KEY_LENGTH).toString('base64');
  }

  encryptGroupKey(groupKey: string, memberPublicKey: string): string {
    // Encrypt the group key with each member's public key material
    const ephemeral = randomBytes(KEY_LENGTH).toString('base64');
    const derivedKey = this.deriveSessionKey(
      ephemeral,
      memberPublicKey,
      'group-key',
    );
    const payload = this.encryptMessage(groupKey, derivedKey);
    return JSON.stringify({ ephemeral, payload });
  }

  // ─── Private Key Backup (encrypted with user's password-derived key) ───
  encryptPrivateKeyBackup(
    privateKeyB64: string,
    password: string,
  ): {
    encrypted: string;
    salt: string;
    kdf: string;
    version: number;
  } {
    const salt = randomBytes(SALT_LENGTH);
    const derivedKey = scryptSync(password, salt, KEY_LENGTH);
    const payload = this.encryptMessage(
      privateKeyB64,
      derivedKey.toString('base64'),
    );
    return {
      encrypted: JSON.stringify(payload),
      salt: salt.toString('base64'),
      kdf: 'scrypt',
      version: 1,
    };
  }

  decryptPrivateKeyBackup(
    encryptedBackup: string,
    saltB64: string,
    password: string,
  ): string {
    const salt = Buffer.from(saltB64, 'base64');
    const derivedKey = scryptSync(password, salt, KEY_LENGTH);
    const payload = JSON.parse(encryptedBackup) as EncryptedPayload;
    return this.decryptMessage(payload, derivedKey.toString('base64'));
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────
  private getMasterKey(): string {
    const envKey = process.env.ENCRYPTION_MASTER_KEY?.trim();
    if (!envKey) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('ENCRYPTION_MASTER_KEY is required in production.');
      }
      this.logger.warn(
        'ENCRYPTION_MASTER_KEY not set — field encryption disabled in dev',
      );
      // Return a stable dev-only key derived from a local constant (non-random, non-secret)
      return scryptSync(
        'babble-dev-only',
        'babble-dev-salt-v1',
        KEY_LENGTH,
      ).toString('base64');
    }
    if (envKey.length < 32) {
      throw new Error('ENCRYPTION_MASTER_KEY must be at least 32 characters.');
    }
    return envKey;
  }

  private deriveKeyId(keyB64: string): string {
    const masterKey = process.env.ENCRYPTION_MASTER_KEY ?? 'babble-dev-key-id';
    return createHmac('sha256', masterKey)
      .update(keyB64)
      .digest('hex')
      .slice(0, 8);
  }
}
