# Tared E2EE Architecture

## Position

Tared must be E2EE-ready from day one, but Day-4 alpha must not claim full production E2EE. Four days is not enough to safely complete Signal-grade messaging, safety number UX, multi-device verification UX, group sender keys, production crypto audit, or historical migration.

The alpha goal is to avoid architectural dead ends:
- Devices exist as first-class security actors.
- Identity keys, signed prekeys, and one-time prekeys are modeled.
- Message envelopes can carry ciphertext.
- Attachments can carry encryption metadata.
- Server modules do not require long-term plaintext assumptions.

## Day-4 Included Foundation

Included:
- `Device` model.
- Device identity key table.
- Signed prekey table.
- One-time prekey table.
- Prekey bundle API.
- Encrypted-message-ready message schema.
- Encrypted-attachment-ready media schema.
- Crypto boundary documentation.

Message envelope fields:
- `encryptionMode`
- `encryptionVersion`
- `ciphertext`
- `plaintextBodyAlpha`
- `attachmentId`
- `senderDeviceId` when implementation reaches device-level send tracking.

Attachment envelope fields:
- `encryptionMode`
- `encryptionKeyRef`
- `sha256`
- `byteSize`
- `mimeType`
- opaque `storageKey`

## Explicitly Deferred

Deferred:
- Full Signal-grade implementation.
- Safety number UX.
- Group sender keys.
- Multi-device key verification UX.
- Production crypto audit.
- Historical message migration.
- Encrypted search.
- Secure backup/recovery.

## Crypto Boundary

Client responsibilities after full E2EE implementation:
- Generate identity key pair on device.
- Generate signed prekeys and one-time prekeys.
- Encrypt message content before upload.
- Encrypt attachment key/material before upload.
- Decrypt message and attachment content locally.
- Verify peer identity through future safety number UX.

Server responsibilities:
- Store public key material.
- Serve prekey bundles.
- Store message envelopes.
- Store encrypted attachment metadata and private media.
- Enforce auth, conversation authorization, rate limits, and replay protection.
- Never require plaintext message content for routing.

Server must not:
- Depend on plaintext body for core delivery.
- Inspect private media contents after validation beyond alpha safety checks.
- Build search, moderation, analytics, or recommendations that require plaintext chat content.

## Alpha Plaintext Mode

Day-4 alpha may use `alpha_plaintext` for text bodies to ship a testable product. This is an explicit alpha mode, not the final architecture.

Rules for alpha plaintext:
- The schema must preserve the encrypted envelope path.
- API names should be envelope-oriented, not plaintext-oriented.
- Clients should render message content from a normalized envelope abstraction.
- No feature should require server-side text inspection to function.
- Do not present alpha as production E2EE.

## Key Lifecycle

Device registration:
1. User signs up or logs in.
2. Client creates or updates a `Device`.
3. Client uploads identity public key, signed prekey, and one-time prekeys.

Prekey retrieval:
1. Sender requests recipient prekey bundle.
2. Server returns identity public key, current signed prekey, and one available one-time prekey.
3. Server marks one-time prekey claimed when used.

Rotation:
- Signed prekeys rotate on a schedule after alpha.
- One-time prekeys are replenished by clients.
- Identity key rotation requires future verification UX and is not treated casually.

## Media and Attachments

Voice, GIF, image, and story media must be private from Day 4.

Future encrypted attachment flow:
1. Client generates attachment encryption key.
2. Client encrypts media locally.
3. Client uploads encrypted bytes.
4. Message envelope includes encrypted attachment key material for recipient devices.
5. Server only stores opaque object and metadata.

Alpha media validation:
- Voice: type, size, duration, playback compatibility.
- GIF: MIME, extension, GIF87a/GIF89a header, size.
- Story images: type, size, dimensions.

## Security Review Checklist

Before any claim of full E2EE:
- Independent crypto design review.
- Implementation review against a known protocol design.
- Safety number UX.
- Device verification UX.
- Multi-device threat model.
- Key rotation and lost-device flows.
- Backup/recovery policy.
- Metadata minimization review.

