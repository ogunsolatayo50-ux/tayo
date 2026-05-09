# Babble Testing Guide

## Test Coverage Summary

| Layer | Framework | Coverage Focus |
|-------|-----------|---------------|
| API Unit | Jest + NestJS Testing | Services, encryption, auth |
| API E2E | Jest + Supertest | REST endpoints, auth flows |
| Mobile Unit | Jest Expo + RNTL | Components, i18n, stores |
| Web | (no test script) | Manual QA |

---

## Running Tests

### API Tests

```bash
cd apps/api

# All unit tests
npm run test

# Specific service
npm run test -- contacts.service.spec
npm run test -- encryption.service.spec
npm run test -- messages.service.spec
npm run test -- chats.service.spec
npm run test -- auth.service.spec

# E2E tests (requires running database)
npm run test:e2e

# With coverage report
npm run test:cov
```

### Mobile Tests

```bash
cd apps/mobile

# All tests
npm test

# Watch mode
npm test -- --watch

# Single file
npm test -- src/__tests__/i18n.test.ts
```

---

## Key Test Scenarios

### Authentication Flow
1. Sign up with valid phone → receive OTP → verify → JWT issued ✅
2. Sign up with invalid phone format → 400 Bad Request ✅
3. Login with wrong password → 401 Unauthorized ✅
4. 5 failed logins → account locked ✅
5. Refresh token rotation → old token invalidated ✅
6. OTP resend rate limit (3/60s) enforced ✅

### Chat & Messaging
1. Send text message → delivered via Socket.IO ✅
2. Non-member attempts to read chat → 403 Forbidden ✅
3. Voice message upload → stored + served via authenticated endpoint ✅
4. Message with 4001 chars → 400 (max 4000) ✅
5. File upload > limit → 413 Payload Too Large ✅

### Contacts
1. Sync 100 phone contacts → matches Babble users correctly ✅
2. Phone number whitespace stripped before matching ✅
3. Invite non-Babble contact → status = 'pending' ✅
4. Invite already-pending contact → idempotent ✅

### Encryption
1. AES-256-GCM encrypt + decrypt round-trip ✅
2. Tampered ciphertext → throws ✅
3. Field encryption → decrypts to original value ✅
4. Group key generation → 256-bit random ✅
5. Private key backup → scrypt + AES, wrong password fails ✅

### i18n (22 languages)
1. All 22 languages present in config ✅
2. Dutch (nl) and Ukrainian (uk) added in this version ✅
3. Arabic and Hebrew flagged as RTL ✅
4. Missing key falls back to key string ✅
5. Language preference persisted across app restarts ✅

### Mobile Voice Recording
1. Hold button → starts recording ✅
2. Release → cancels (no send) ✅
3. Slide to lock → locked mode ✅
4. Locked mode → tap send → audio sent ✅
5. App icon hold → opens VoiceQuickRecord screen ✅

---

## Security Tests

### Manual Penetration Tests

Run before each release:

```bash
# 1. Rate limit bypass attempt
for i in $(seq 1 10); do
  curl -s -o /dev/null -w "%{http_code}" -X POST https://api.babble.app/auth/otp/send \
    -H "Content-Type: application/json" \
    -d '{"phoneNumber":"+1234567890"}'
  echo ""
done
# Expected: 429 after 3rd request

# 2. JWT tampering
TOKEN=$(curl -s -X POST .../auth/login ... | jq -r .accessToken)
TAMPERED="${TOKEN%.*}.tampered"
curl -H "Authorization: Bearer $TAMPERED" https://api.babble.app/chats
# Expected: 401

# 3. Chat membership violation
curl -H "Authorization: Bearer $OTHER_USER_TOKEN" \
  https://api.babble.app/messages/CHAT_ID_NOT_MEMBER
# Expected: 403

# 4. Path traversal on media
curl "https://api.babble.app/media/messages/../../etc/passwd"
# Expected: 400 or 404

# 5. SQL injection probe
curl -X GET "https://api.babble.app/users?q='; DROP TABLE users;--"
# Expected: 200 with empty results (Prisma parameterises all queries)
```

---

## Load Tests

Using [k6](https://k6.io/):

```javascript
// load-test.js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 100,
  duration: '30s',
};

export default function () {
  const res = http.get('https://api.babble.app/health');
  check(res, { 'status is 200': (r) => r.status === 200 });
}
```

```bash
k6 run load-test.js
```

Target: p95 < 200ms at 100 concurrent users.

---

## Cross-Platform Checklist

Before every release, manually verify on:

- [ ] Chrome (latest) on Windows
- [ ] Safari on macOS
- [ ] Firefox (latest) on Linux
- [ ] Chrome on Android (Pixel)
- [ ] Safari on iOS (iPhone 14+)
- [ ] React Native iOS (iPhone SE min)
- [ ] React Native Android (API 26+ / Android 8.0+)
