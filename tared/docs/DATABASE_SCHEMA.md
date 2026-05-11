# Tared Database Schema Direction

Database: PostgreSQL

ORM: Prisma

This document defines schema direction for the Day-4 alpha. Field names may be adapted to Prisma conventions during implementation, but contract meaning must remain stable unless approved by the Master Architect.

## Core Enums

```prisma
enum DevicePlatform {
  ios
  android
}

enum ConversationType {
  direct
}

enum MessageKind {
  text
  voice
  gif
  image
  system
}

enum EncryptionMode {
  alpha_plaintext
  e2ee_v1
}

enum MediaKind {
  voice
  gif
  story_image
  avatar
}

enum CallState {
  ringing
  accepted
  rejected
  ended
  expired
}

enum CallMediaMode {
  audio
  video
}
```

## User and Session Models

`User`
- `id`
- `email`
- `passwordHash`
- `displayName`
- `avatarMediaId`
- `themePreference`
- `frameOptionId`
- `createdAt`
- `updatedAt`

Indexes:
- unique `email`
- `createdAt`

`Session`
- `id`
- `userId`
- `deviceId`
- `tokenHash`
- `expiresAt`
- `revokedAt`
- `createdAt`

Indexes:
- unique `tokenHash`
- `userId`
- `deviceId`
- `expiresAt`

`Device`
- `id`
- `userId`
- `platform`
- `deviceName`
- `pushToken`
- `lastSeenAt`
- `createdAt`
- `updatedAt`

Indexes:
- `userId`
- `platform`

## E2EE Key Foundation

`DeviceIdentityKey`
- `id`
- `userId`
- `deviceId`
- `identityKeyPublic`
- `createdAt`
- `rotatedAt`

Indexes:
- unique `deviceId`
- `userId`

`SignedPrekey`
- `id`
- `userId`
- `deviceId`
- `keyId`
- `publicKey`
- `signature`
- `createdAt`
- `expiresAt`
- `replacedAt`

Indexes:
- unique `deviceId, keyId`
- `userId, deviceId`
- `expiresAt`

`OneTimePrekey`
- `id`
- `userId`
- `deviceId`
- `keyId`
- `publicKey`
- `claimedAt`
- `claimedByUserId`
- `createdAt`

Indexes:
- unique `deviceId, keyId`
- `userId, deviceId, claimedAt`

## Conversations

`Conversation`
- `id`
- `type`
- `createdAt`
- `updatedAt`
- `lastMessageId`

Indexes:
- `type, updatedAt`

`ConversationParticipant`
- `id`
- `conversationId`
- `userId`
- `joinedAt`
- `leftAt`
- `role`

Indexes:
- unique `conversationId, userId`
- `userId, conversationId`

Direct conversation uniqueness:
- Add a deterministic direct pair key such as `directPairKey` on `Conversation` or a companion table to prevent duplicate direct chats.

## Messages

`Message`
- `id`
- `conversationId`
- `senderUserId`
- `clientMessageId`
- `kind`
- `encryptionMode`
- `encryptionVersion`
- `ciphertext`
- `plaintextBodyAlpha`
- `attachmentId`
- `createdAt`
- `deletedAt`

Alpha rule:
- Text can use `plaintextBodyAlpha` during Day 4.
- The model must also include `ciphertext` and encryption metadata so E2EE can replace plaintext without reshaping conversation logic.

Indexes:
- unique `senderUserId, clientMessageId`
- `conversationId, createdAt`
- `senderUserId, createdAt`

`MessageRecipientState`
- `id`
- `messageId`
- `userId`
- `deliveredAt`
- `readAt`

Indexes:
- unique `messageId, userId`
- `userId, readAt`

`Reaction`
- `id`
- `messageId`
- `userId`
- `emojiKey`
- `createdAt`

Indexes:
- unique `messageId, userId, emojiKey`
- `messageId`
- `userId`

## Media

`MediaObject`
- `id`
- `ownerUserId`
- `conversationId`
- `storyId`
- `kind`
- `storageBucket`
- `storageKey`
- `fileName`
- `mimeType`
- `byteSize`
- `durationMs`
- `width`
- `height`
- `sha256`
- `encryptionMode`
- `encryptionKeyRef`
- `createdAt`
- `validatedAt`
- `deletedAt`

Indexes:
- `ownerUserId, createdAt`
- `conversationId, createdAt`
- `kind, createdAt`
- unique `storageBucket, storageKey`

Media access is private. Do not model permanent public URLs.

## Stories

`Story`
- `id`
- `userId`
- `mediaId`
- `captionAlpha`
- `createdAt`
- `expiresAt`
- `deletedAt`

Indexes:
- `userId, createdAt`
- `expiresAt`
- `deletedAt, expiresAt`

## Profile and Frames

`FrameOption`
- `id`
- `key`
- `displayName`
- `themeFamily`
- `isEnabled`
- `createdAt`

Indexes:
- unique `key`
- `isEnabled`

Profile fields may live on `User` for alpha. Split into `UserProfile` later only if needed.

## Calls

`CallSession`
- `id`
- `conversationId`
- `callerUserId`
- `calleeUserId`
- `state`
- `mediaMode`
- `createdAt`
- `acceptedAt`
- `rejectedAt`
- `endedAt`
- `expiresAt`
- `endedReason`
- `nonce`

Indexes:
- unique `id`
- `conversationId, createdAt`
- `callerUserId, createdAt`
- `calleeUserId, createdAt`
- `state, expiresAt`

Replay protection:
- `id` plus `nonce` is generated server-side.
- Terminal states reject future mutation and signaling.
- Expiry rejects stale call IDs.

## Scale-Ready Index Guidance

Required alpha indexes:
- Session token lookup and expiry.
- User email lookup.
- Conversation participant membership.
- Conversation message pagination.
- Message idempotency by `senderUserId, clientMessageId`.
- Reaction uniqueness.
- Media ownership/scope lookup.
- Active story expiry filtering.
- Call session state/expiry.

Future indexes may be added after real query plans are observed.

