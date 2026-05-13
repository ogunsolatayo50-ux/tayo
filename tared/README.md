# Tared Native Alpha

Tared is a native iOS and Android messaging app with the promise of unladen communication: no ads, no behavioral tracking, and no unnecessary bloat.

This repository area contains the approved planning docs, backend/database foundation, native iOS scaffold, and native Android scaffold/integration work for the Tared alpha.

## Current Alpha Status

Backend path: `tared/apps/api`

Mobile paths:
- iOS: `tared/apps/ios`
- Android: `tared/apps/android`

Included:
- NestJS API with auth, chat, private media, stories, profile/frames, and call signaling foundation.
- Prisma schema for PostgreSQL with E2EE-ready user/device/key/message/media/call data model.
- Redis-ready configuration placeholder.
- Health endpoint at `/v2/health` and database readiness endpoint at `/v2/health/ready`.
- Backend alpha hardening for CORS, request IDs, basic security headers, bounded JSON body parsing, request validation, and in-memory rate limits.
- Configurable private media storage with local and S3-compatible drivers. Media remains behind authenticated backend endpoints.
- Native SwiftUI iOS app scaffold and feature wiring.
- Native Kotlin + Jetpack Compose Android app scaffold and feature wiring.
- Android Gradle wrapper and Windows build instructions.

Verified:
- Android debug build: `gradlew.bat assembleDebug` passed after Android build tooling was installed.
- Android native WebRTC foundation source/build verification passed.
- iOS native WebRTC foundation is committed and statically reviewed.
- Initial Prisma migration is created and smoke-tested against local Docker Postgres.

Still required before 20-user tester links:
- iOS build verification on Mac/Xcode.
- Committed Prisma migration reviewed and deployed to the alpha database.
- VPS Docker Compose + Caddy backend deployment and release smoke tests.
- S3/MinIO private media storage smoke-tested against the internal alpha bucket, or explicit local single-instance storage acceptance.
- TURN provisioning and real-network call verification.
- Internal iOS and Android distribution artifacts.
- Full real-device QA checklist.

## Local Services

Start local alpha services:

```bash
docker compose -f tared/docker-compose.yml up -d postgres redis minio minio-init
```

Copy env values from `tared/.env.example` into the API runtime environment before running the API. Use `MEDIA_STORAGE_DRIVER=s3` with S3/MinIO credentials for tester deployment; `MEDIA_STORAGE_DRIVER=local` is local/single-instance only.

The Docker Compose API service is available for deployment preparation, but it does not create migrations automatically. Review committed Prisma migrations and run `npm run prisma:migrate:deploy` before using it as a release-like backend.

## API Checks

From `tared/apps/api`:

```bash
npm install
npm run prisma:validate
npm run lint
npm run test
npm run build
```

## Backend Deployment Smoke

From `tared/apps/api`, run this against an internal alpha backend after migrations are deployed:

```powershell
$env:TARED_ALPHA_BASE_URL="https://<alpha-domain>"
$env:TARED_ALPHA_TEST_PASSWORD="replace-with-temporary-smoke-password"
$env:TARED_ALPHA_TEST_EMAIL_PREFIX="tared-alpha-smoke"
npm.cmd run smoke:alpha
```

This creates synthetic smoke-test users and exercises health, auth, direct chat, text messaging, reactions, private GIF media through the configured storage driver, and call session lifecycle paths. Socket.IO realtime and TURN behavior still need manual/real-device smoke checks.

## VPS Alpha Deployment Path

Chosen backend target for internal alpha smoke is a VPS running Docker Compose services for API, Postgres, Redis, and MinIO, with Caddy as the public HTTPS reverse proxy.

Manual deployment outline:

```bash
cd /opt/tared-alpha
git clone <repo-url> babble
cd babble
git checkout wip/phase0-rebuild
docker compose -f tared/docker-compose.yml up -d postgres redis minio minio-init
docker compose -f tared/docker-compose.yml run --rm api npm run prisma:migrate:deploy
docker compose -f tared/docker-compose.yml up -d api
```

Then run Caddy on the VPS to proxy `https://<alpha-domain>` to `http://127.0.0.1:4000`, and run `npm.cmd run smoke:alpha` from a local machine with `TARED_ALPHA_BASE_URL=https://<alpha-domain>`.

Use `NODE_ENV=production`, Docker-internal `DATABASE_URL`/`REDIS_URL`/`S3_ENDPOINT`, and server-only secrets on the VPS. Do not commit real domains, passwords, keys, or TURN credentials.

## Android Checks

From `tared/apps/android` on Windows:

```powershell
.\gradlew.bat --version
.\gradlew.bat tasks
.\gradlew.bat assembleDebug
```

Do not commit `local.properties`; use `local.properties.example` for machine-specific Android SDK path guidance.
