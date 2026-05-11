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
- Health endpoint at `/v2/health`.
- Native SwiftUI iOS app scaffold and feature wiring.
- Native Kotlin + Jetpack Compose Android app scaffold and feature wiring.
- Android Gradle wrapper and Windows build instructions.

Verified:
- Android debug build: `gradlew.bat assembleDebug` passed after Android build tooling was installed.

Still required before 20-user tester links:
- Real native WebRTC media implementation on iOS and Android.
- iOS build verification on Mac/Xcode.
- Backend deployment and release smoke tests.
- Internal iOS and Android distribution artifacts.
- Full real-device QA checklist.

## Local Services

Start local database services:

```bash
docker compose -f tared/docker-compose.yml up -d postgres redis
```

Copy env values from `tared/.env.example` into the API runtime environment before running the API.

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
