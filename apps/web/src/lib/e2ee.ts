const PRIVATE_KEY_PREFIX = "babblePrivateIdentityKey:";
const PUBLIC_KEY_PREFIX = "babblePublicIdentityKey:";
const CHAT_KEY_PREFIX = "babbleChatKey:";

export function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
}

export function base64ToArrayBuffer(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes.buffer;
}

export async function ensureIdentityKeyPair(userId: string) {
  const privateKeyStorageKey = `${PRIVATE_KEY_PREFIX}${userId}`;
  const publicKeyStorageKey = `${PUBLIC_KEY_PREFIX}${userId}`;

  const existingPrivateKey = localStorage.getItem(privateKeyStorageKey);
  const existingPublicKey = localStorage.getItem(publicKeyStorageKey);

  if (existingPrivateKey && existingPublicKey) {
    return {
      publicKey: existingPublicKey,
      privateKey: existingPrivateKey,
    };
  }

  const keyPair = await crypto.subtle.generateKey(
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    ["deriveKey"],
  );

  const exportedPrivateKey = await crypto.subtle.exportKey(
    "pkcs8",
    keyPair.privateKey,
  );

  const exportedPublicKey = await crypto.subtle.exportKey(
    "spki",
    keyPair.publicKey,
  );

  const privateKey = arrayBufferToBase64(exportedPrivateKey);
  const publicKey = arrayBufferToBase64(exportedPublicKey);

  localStorage.setItem(privateKeyStorageKey, privateKey);
  localStorage.setItem(publicKeyStorageKey, publicKey);

  return {
    publicKey,
    privateKey,
  };
}

export function getStoredPrivateIdentityKey(userId: string) {
  return localStorage.getItem(`${PRIVATE_KEY_PREFIX}${userId}`);
}

export function getStoredPublicIdentityKey(userId: string) {
  return localStorage.getItem(`${PUBLIC_KEY_PREFIX}${userId}`);
}

export async function importPrivateIdentityKey(privateKey: string) {
  return crypto.subtle.importKey(
    "pkcs8",
    base64ToArrayBuffer(privateKey),
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    false,
    ["deriveKey"],
  );
}

export async function importPublicIdentityKey(publicKey: string) {
  return crypto.subtle.importKey(
    "spki",
    base64ToArrayBuffer(publicKey),
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    false,
    [],
  );
}

export async function generateChatKey() {
  const key = await crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"],
  );

  const exported = await crypto.subtle.exportKey("raw", key);
  return arrayBufferToBase64(exported);
}

export function storeChatKey(chatId: string, chatKey: string) {
  localStorage.setItem(`${CHAT_KEY_PREFIX}${chatId}`, chatKey);
}

export function getStoredChatKey(chatId: string) {
  return localStorage.getItem(`${CHAT_KEY_PREFIX}${chatId}`);
}

export async function importChatKey(chatKey: string) {
  return crypto.subtle.importKey(
    "raw",
    base64ToArrayBuffer(chatKey),
    {
      name: "AES-GCM",
    },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptChatKeyForUser(
  chatKey: string,
  recipientPublicKeyBase64: string,
  senderPrivateKeyBase64: string,
) {
  const senderPrivateKey = await importPrivateIdentityKey(senderPrivateKeyBase64);
  const recipientPublicKey = await importPublicIdentityKey(
    recipientPublicKeyBase64,
  );

  const sharedKey = await crypto.subtle.deriveKey(
    {
      name: "ECDH",
      public: recipientPublicKey,
    },
    senderPrivateKey,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt"],
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
    },
    sharedKey,
    base64ToArrayBuffer(chatKey),
  );

  return JSON.stringify({
    v: 1,
    type: "encrypted-chat-key",
    alg: "ECDH-P256+A256GCM",
    iv: arrayBufferToBase64(iv.buffer),
    ciphertext: arrayBufferToBase64(encrypted),
  });
}

export async function decryptChatKey(
  encryptedPayload: string,
  senderPublicKeyBase64: string,
  recipientPrivateKeyBase64: string,
) {
  const parsed = JSON.parse(encryptedPayload) as {
    v: number;
    type: string;
    alg: string;
    iv: string;
    ciphertext: string;
  };

  if (parsed.type !== "encrypted-chat-key") {
    throw new Error("Invalid encrypted chat key payload.");
  }

  const recipientPrivateKey = await importPrivateIdentityKey(
    recipientPrivateKeyBase64,
  );
  const senderPublicKey = await importPublicIdentityKey(senderPublicKeyBase64);

  const sharedKey = await crypto.subtle.deriveKey(
    {
      name: "ECDH",
      public: senderPublicKey,
    },
    recipientPrivateKey,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["decrypt"],
  );

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64ToArrayBuffer(parsed.iv),
    },
    sharedKey,
    base64ToArrayBuffer(parsed.ciphertext),
  );

  return arrayBufferToBase64(decrypted);
}

export async function encryptTextMessage(plainText: string, chatKey: string) {
  const key = await importChatKey(chatKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
    },
    key,
    encoded,
  );

  return JSON.stringify({
    v: 1,
    type: "encrypted-text",
    alg: "A256GCM",
    iv: arrayBufferToBase64(iv.buffer),
    ciphertext: arrayBufferToBase64(encrypted),
  });
}

export async function decryptTextMessage(
  encryptedPayload: string,
  chatKey: string,
) {
  const parsed = JSON.parse(encryptedPayload) as {
    v: number;
    type: string;
    alg: string;
    iv: string;
    ciphertext: string;
  };

  if (parsed.type !== "encrypted-text") {
    return encryptedPayload;
  }

  const key = await importChatKey(chatKey);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64ToArrayBuffer(parsed.iv),
    },
    key,
    base64ToArrayBuffer(parsed.ciphertext),
  );

  return new TextDecoder().decode(decrypted);
}

export async function encryptFileForUpload(file: File, chatKey: string) {
  const key = await importChatKey(chatKey);
  const fileIv = crypto.getRandomValues(new Uint8Array(12));
  const fileBuffer = await file.arrayBuffer();

  const encryptedFile = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: fileIv,
    },
    key,
    fileBuffer,
  );

  const encryptedMetadata = await encryptTextMessage(
    JSON.stringify({
      v: 1,
      type: "encrypted-file-metadata",
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      fileIv: arrayBufferToBase64(fileIv.buffer),
    }),
    chatKey,
  );

  return {
    encryptedBlob: new Blob([encryptedFile], {
      type: "application/octet-stream",
    }),
    encryptedMetadata,
    uploadFileName: `encrypted-${crypto.randomUUID()}.babble`,
  };
}

export async function decryptUploadedFile(
  encryptedBlob: Blob,
  encryptedMetadata: string | null | undefined,
  chatKey: string,
) {
  if (!encryptedMetadata) {
    return {
      blob: encryptedBlob,
      fileName: "download",
      mimeType: encryptedBlob.type || "application/octet-stream",
    };
  }

  const metadataText = await decryptTextMessage(encryptedMetadata, chatKey);

  const metadata = JSON.parse(metadataText) as {
    v: number;
    type: string;
    fileName: string;
    mimeType: string;
    size: number;
    fileIv: string;
  };

  if (metadata.type !== "encrypted-file-metadata") {
    throw new Error("Invalid encrypted file metadata.");
  }

  const key = await importChatKey(chatKey);
  const encryptedBuffer = await encryptedBlob.arrayBuffer();

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64ToArrayBuffer(metadata.fileIv),
    },
    key,
    encryptedBuffer,
  );

  return {
    blob: new Blob([decrypted], {
      type: metadata.mimeType || "application/octet-stream",
    }),
    fileName: metadata.fileName || "download",
    mimeType: metadata.mimeType || "application/octet-stream",
  };
}

const IDENTITY_BACKUP_KDF_ITERATIONS = 250000;
const IDENTITY_BACKUP_KDF = `PBKDF2-SHA256:${IDENTITY_BACKUP_KDF_ITERATIONS}`;

export type IdentityKeyBackupExport = {
  publicIdentityKey: string;
  encryptedPrivateIdentityKeyBackup: string;
  identityKeyBackupSalt: string;
  identityKeyBackupKdf: string;
  identityKeyBackupVersion: number;
};

export function hasStoredIdentityKeyPair(userId: string) {
  return Boolean(
    getStoredPrivateIdentityKey(userId) && getStoredPublicIdentityKey(userId),
  );
}

export function storeIdentityKeyPair(data: {
  userId: string;
  publicKey: string;
  privateKey: string;
}) {
  localStorage.setItem(`${PRIVATE_KEY_PREFIX}${data.userId}`, data.privateKey);
  localStorage.setItem(`${PUBLIC_KEY_PREFIX}${data.userId}`, data.publicKey);
}

async function deriveIdentityBackupKey(passphrase: string, saltBase64: string) {
  const passphraseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: base64ToArrayBuffer(saltBase64),
      iterations: IDENTITY_BACKUP_KDF_ITERATIONS,
      hash: "SHA-256",
    },
    passphraseKey,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function createIdentityKeyBackup(
  userId: string,
  passphrase: string,
): Promise<IdentityKeyBackupExport> {
  const trimmedPassphrase = passphrase.trim();

  if (trimmedPassphrase.length < 12) {
    throw new Error("Use a recovery passphrase with at least 12 characters.");
  }

  const { publicKey, privateKey } = await ensureIdentityKeyPair(userId);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltBase64 = arrayBufferToBase64(salt.buffer);
  const key = await deriveIdentityBackupKey(trimmedPassphrase, saltBase64);
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const plaintext = JSON.stringify({
    v: 1,
    type: "identity-key-backup-plaintext",
    publicKey,
    privateKey,
  });

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
    },
    key,
    new TextEncoder().encode(plaintext),
  );

  return {
    publicIdentityKey: publicKey,
    encryptedPrivateIdentityKeyBackup: JSON.stringify({
      v: 1,
      type: "encrypted-private-identity-key-backup",
      alg: "PBKDF2-SHA256+A256GCM",
      iv: arrayBufferToBase64(iv.buffer),
      ciphertext: arrayBufferToBase64(encrypted),
    }),
    identityKeyBackupSalt: saltBase64,
    identityKeyBackupKdf: IDENTITY_BACKUP_KDF,
    identityKeyBackupVersion: 1,
  };
}

export async function restoreIdentityKeyBackup(data: {
  userId: string;
  passphrase: string;
  encryptedPrivateIdentityKeyBackup: string;
  identityKeyBackupSalt: string;
}) {
  const trimmedPassphrase = data.passphrase.trim();

  if (!trimmedPassphrase) {
    throw new Error("Enter your recovery passphrase.");
  }

  const parsed = JSON.parse(data.encryptedPrivateIdentityKeyBackup) as {
    v: number;
    type: string;
    alg: string;
    iv: string;
    ciphertext: string;
  };

  if (parsed.type !== "encrypted-private-identity-key-backup") {
    throw new Error("Invalid identity key backup.");
  }

  const key = await deriveIdentityBackupKey(
    trimmedPassphrase,
    data.identityKeyBackupSalt,
  );

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64ToArrayBuffer(parsed.iv),
    },
    key,
    base64ToArrayBuffer(parsed.ciphertext),
  );

  const backup = JSON.parse(new TextDecoder().decode(decrypted)) as {
    v: number;
    type: string;
    publicKey: string;
    privateKey: string;
  };

  if (backup.type !== "identity-key-backup-plaintext") {
    throw new Error("Invalid restored identity key payload.");
  }

  storeIdentityKeyPair({
    userId: data.userId,
    publicKey: backup.publicKey,
    privateKey: backup.privateKey,
  });

  return {
    publicKey: backup.publicKey,
    privateKey: backup.privateKey,
  };
}

