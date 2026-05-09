# Babble Security Review

## Overview

This document summarises the security controls implemented across the Babble stack
(API, Web, iOS, Android) and identifies any outstanding risk areas.

---

## 1. Authentication

| Control | Status | Notes |
|---------|--------|-------|
| Phone OTP (6-digit, 6 min TTL, 5 max attempts) | ✅ | `PhoneVerification` table |
| Password login (bcrypt hash, nullable) | ✅ | `auth.service.ts` |
| JWT access tokens (15 min) + refresh tokens (30 day) | ✅ | `auth.service.ts` |
| Refresh token rotation on use | ✅ | Old hash invalidated on each refresh |
| Account lockout after 5 failed logins | ✅ | `lockedUntil` field |
| 2FA (TOTP) — schema ready | ⚠️ | Stored in `totpSecret`; UI flow pending |
| Biometric (Face ID / Touch ID) — mobile | ✅ | `expo-local-authentication` |

**Recommendation:** Enable 2FA enforcement in settings UI before public launch.

---

## 2. Authorisation

| Control | Status | Notes |
|---------|--------|-------|
| JWT guard on all protected routes | ✅ | `JwtAuthGuard` |
| Chat membership gate (`assertUserIsChatMember`) | ✅ | All chat/message/media ops |
| User discovery shape — no sensitive fields | ✅ | Only `id, fullName, phoneNumber, username, bio, avatarUrl` |
| Socket.IO JWT verification on handshake | ✅ | `MessagesGateway.handleConnection` |
| Socket.IO userId from server token (never client-supplied) | ✅ | `client.data.userId` only |
| Call signaling session gate (`getSignalableSessionForUser`) | ✅ | All `call:*` events |

---

## 3. Input Validation

| Control | Status | Notes |
|---------|--------|-------|
| NestJS `ValidationPipe` (whitelist + forbidNonWhitelisted) | ✅ | `main.ts` |
| E.164 phone number regex validation | ✅ | Auth DTOs |
| Username alphanumeric/underscore 3-30 chars | ✅ | Auth + profile DTOs |
| OTP 6-digit regex validation | ✅ | `OtpVerifyDto` |
| Max payload size (WebSocket 64 KB) | ✅ | `maxHttpBufferSize` |
| File upload size limits (Multer) | ✅ | `app.module.ts` |
| SQL injection: Prisma parameterised queries only | ✅ | No raw queries |

---

## 4. Rate Limiting

| Endpoint | Limit |
|----------|-------|
| `POST /auth/signup` | 5 / 60s |
| `POST /auth/login` | 10 / 60s |
| `POST /auth/otp/send` | 3 / 60s |
| `POST /auth/otp/verify` | 5 / 60s |
| `POST /contacts/sync` | 5 / 60s |
| WebSocket events (per user) | 60 / 10s |

All enforced via `@nestjs/throttler`.

---

## 5. Encryption

| Control | Status | Notes |
|---------|--------|-------|
| HTTPS / TLS in production | ✅ (nginx) | Certificate management via Let's Encrypt |
| AES-256-GCM message encryption | ✅ | `EncryptionService` |
| HKDF session key derivation | ✅ | Per-session ephemeral keys |
| Field-level DB encryption | ✅ | `encryptField` / `decryptField` |
| Private key backup — scrypt + AES-256-GCM | ✅ | Password-derived key |
| Mobile tokens — expo-secure-store (Keychain/Keystore) | ✅ | Not AsyncStorage |
| Server never sees plaintext (E2E) | ✅ | Architecture doc states this |

---

## 6. Media Security

| Control | Status | Notes |
|---------|--------|-------|
| Message media served only via authenticated endpoint | ✅ | `GET /media/messages/:storageKey` |
| Story media served only via authenticated endpoint | ✅ | `GET /media/stories/:storageKey` |
| Public avatars served from `/uploads/` (intentional) | ✅ | Not a vulnerability |
| Path traversal prevention | ✅ | `safe-path.ts` util |
| Image processing via Sharp (resizes, strips EXIF) | ✅ | `media-storage.service.ts` |

---

## 7. CORS

Production origins: `https://babble.app`, `https://app.babble.app`
Development: `http://localhost:3000`
Credentials allowed only from listed origins.

---

## 8. Audit Logging

All sensitive actions are logged to `AuditLog`:
- `contacts.sync`, `contacts.invite_sent`
- `auth.signup`, `auth.login`, `auth.logout`
- `media.upload`, `story.create`, `story.delete`
- `user.settings_changed`

---

## 9. Outstanding Risks

| Risk | Severity | Mitigation |
|------|----------|-----------|
| TOTP 2FA not wired to UI | Medium | Add 2FA screen before launch |
| No CSP headers on web | Medium | Add Next.js security headers in `next.config.js` |
| OTP sent to console in dev mode | Low | Acceptable for development |
| WebRTC ICE candidate leakage (IP exposure) | Low | Use TURN server in production |
| Push subscription endpoint stored in plain text | Low | Acceptable; not a secret |

---

## 10. Security Checklist for Launch

- [ ] ENCRYPTION_MASTER_KEY set in production secrets
- [ ] JWT_SECRET set to 64+ char random string
- [ ] SSL certificate valid and auto-renewing
- [ ] Rate limiting tested under load
- [ ] Audit logs monitored / alerting configured
- [ ] 2FA UI completed and tested
- [ ] TURN server configured for WebRTC
- [ ] CSP headers added to Next.js config
- [ ] Penetration test completed
