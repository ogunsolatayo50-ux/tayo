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
- Backend deployment and release smoke tests.
- S3-compatible private media storage implementation or explicit local-alpha storage acceptance.
- TURN provisioning and real-network call verification.
- Internal iOS and Android distribution artifacts.
- Full real-device QA checklist.

## Local Services

Start local alpha services:

```bash
docker compose -f tared/docker-compose.yml up -d postgres redis minio
```

Copy env values from `tared/.env.example` into the API runtime environment before running the API.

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

## Android Checks

From `tared/apps/android` on Windows:

```powershell
.\gradlew.bat --version
.\gradlew.bat tasks
.\gradlew.bat assembleDebug
```

Do not commit `local.properties`; use `local.properties.example` for machine-specific Android SDK path guidance.
