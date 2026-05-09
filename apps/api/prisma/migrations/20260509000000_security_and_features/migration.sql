-- Security & Features Migration
-- Adds: refresh tokens, phone verification, audit logs, 
--        E2E encryption fields, contacts, content objects

-- Refresh tokens for JWT rotation
CREATE TABLE "RefreshToken" (
  "id"         TEXT NOT NULL,
  "userId"     TEXT NOT NULL,
  "tokenHash"  TEXT NOT NULL,
  "expiresAt"  TIMESTAMP(3) NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RefreshToken_userId_key" ON "RefreshToken"("userId");
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Phone OTP verification
CREATE TABLE "PhoneVerification" (
  "id"          TEXT NOT NULL,
  "phoneNumber" TEXT NOT NULL,
  "otpHash"     TEXT NOT NULL,
  "expiresAt"   TIMESTAMP(3) NOT NULL,
  "attempts"    INTEGER NOT NULL DEFAULT 0,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PhoneVerification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PhoneVerification_phoneNumber_key" ON "PhoneVerification"("phoneNumber");

-- Audit logging
CREATE TABLE "AuditLog" (
  "id"        TEXT NOT NULL,
  "userId"    TEXT,
  "action"    TEXT NOT NULL,
  "metadata"  JSONB NOT NULL DEFAULT '{}',
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- User security fields
ALTER TABLE "User" 
  ADD COLUMN IF NOT EXISTS "phoneVerified"   BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "passwordHash"    TEXT,
  ADD COLUMN IF NOT EXISTS "totpSecret"      TEXT,
  ADD COLUMN IF NOT EXISTS "totpEnabled"     BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lockedUntil"     TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lastLoginAt"     TIMESTAMP(3);

-- E2E encryption fields on messages
ALTER TABLE "Message"
  ADD COLUMN IF NOT EXISTS "encryptedIv"  TEXT,
  ADD COLUMN IF NOT EXISTS "encryptedTag" TEXT,
  ADD COLUMN IF NOT EXISTS "messageKeyId" TEXT,
  ADD COLUMN IF NOT EXISTS "category"     TEXT,
  ADD COLUMN IF NOT EXISTS "priority"     TEXT,
  ADD COLUMN IF NOT EXISTS "aiSummary"    TEXT;

-- Chat background customization
ALTER TABLE "UserSettings"
  ADD COLUMN IF NOT EXISTS "chatBackgroundUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "statusType"        TEXT NOT NULL DEFAULT 'AVAILABLE',
  ADD COLUMN IF NOT EXISTS "statusMessage"     TEXT,
  ADD COLUMN IF NOT EXISTS "statusEmoji"       TEXT DEFAULT '🟢',
  ADD COLUMN IF NOT EXISTS "statusExpiresAt"   TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "workingHoursStart" TEXT DEFAULT '09:00',
  ADD COLUMN IF NOT EXISTS "workingHoursEnd"   TEXT DEFAULT '17:00',
  ADD COLUMN IF NOT EXISTS "timezone"          TEXT DEFAULT 'UTC';

-- Group chat key versioning
ALTER TABLE "Chat"
  ADD COLUMN IF NOT EXISTS "groupKeyVersion" INTEGER NOT NULL DEFAULT 1;

-- Chat member roles
ALTER TABLE "ChatMember"
  ADD COLUMN IF NOT EXISTS "role" TEXT NOT NULL DEFAULT 'member';

-- Contacts
CREATE TABLE "Contact" (
  "id"            TEXT NOT NULL,
  "ownerId"       TEXT NOT NULL,
  "contactUserId" TEXT,
  "name"          TEXT NOT NULL,
  "phoneNumber"   TEXT NOT NULL,
  "email"         TEXT,
  "inviteStatus"  TEXT NOT NULL DEFAULT 'not_invited',
  "invitedAt"     TIMESTAMP(3),
  "syncedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Contact_ownerId_phoneNumber_key" ON "Contact"("ownerId", "phoneNumber");
CREATE INDEX "Contact_ownerId_idx" ON "Contact"("ownerId");
CREATE INDEX "Contact_contactUserId_idx" ON "Contact"("contactUserId");
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_contactUserId_fkey"
  FOREIGN KEY ("contactUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Smart content storage
CREATE TABLE "ContentObject" (
  "id"          TEXT NOT NULL,
  "chatId"      TEXT NOT NULL,
  "messageId"   TEXT,
  "type"        TEXT NOT NULL,
  "subtype"     TEXT,
  "fileName"    TEXT,
  "filePath"    TEXT,
  "url"         TEXT,
  "size"        INTEGER,
  "duration"    INTEGER,
  "metadata"    JSONB NOT NULL DEFAULT '{}',
  "indexedText" TEXT,
  "createdDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sharedBy"    TEXT,
  CONSTRAINT "ContentObject_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ContentObject_chatId_type_idx" ON "ContentObject"("chatId", "type");
CREATE INDEX "ContentObject_chatId_createdDate_idx" ON "ContentObject"("chatId", "createdDate");
CREATE INDEX "ContentObject_type_idx" ON "ContentObject"("type");
ALTER TABLE "ContentObject" ADD CONSTRAINT "ContentObject_chatId_fkey"
  FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Call session enhancements
ALTER TABLE "CallSession"
  ADD COLUMN IF NOT EXISTS "maxParticipants"   INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS "recordingEnabled"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "callType"          TEXT;

-- Push subscription platform field
ALTER TABLE "PushSubscription"
  ADD COLUMN IF NOT EXISTS "platform" TEXT NOT NULL DEFAULT 'web';
