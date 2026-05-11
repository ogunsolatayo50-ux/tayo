# Tared Alpha Deployment Guide

## Deployment Position

Tared Native Alpha is internal-only:
- Internal iOS tester link only.
- Internal Android tester link/APK only.
- No public App Store release.
- No public Play Store release.

## Required Services

Backend:
- Node.js runtime for NestJS.
- PostgreSQL.
- Redis-ready configuration.
- S3-compatible object storage.
- HTTPS endpoint.

Local/dev:
- Docker Compose for PostgreSQL, optional Redis, optional MinIO.

## Environment Variables

Backend:
- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- `SESSION_SECRET`
- `CORS_ALLOWED_ORIGINS`
- `REDIS_URL`
- `S3_ENDPOINT`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `MEDIA_MAX_VOICE_BYTES`
- `MEDIA_MAX_GIF_BYTES`
- `MEDIA_MAX_STORY_IMAGE_BYTES`
- `WEBRTC_STUN_URLS`
- `WEBRTC_TURN_URLS`
- `WEBRTC_TURN_USERNAME`
- `WEBRTC_TURN_CREDENTIAL`
- `RATE_LIMIT_AUTH`
- `RATE_LIMIT_MESSAGES`
- `RATE_LIMIT_MEDIA`
- `RATE_LIMIT_SIGNALING`

## Docker Compose Plan

Local Docker Compose should provide:
- `postgres`
- `redis` or Redis-compatible placeholder.
- `minio` or S3-compatible local storage.
- backend service once scaffold exists.

Volumes:
- PostgreSQL data.
- MinIO data.

Health checks:
- PostgreSQL readiness.
- Backend `/v2/health`.

## Backend Release Steps

1. Provision PostgreSQL.
2. Provision S3-compatible bucket.
3. Configure Redis URL or documented disabled alpha mode.
4. Set environment variables.
5. Run Prisma migrations.
6. Start backend.
7. Verify `/v2/health`.
8. Run critical API smoke tests.
9. Verify media upload/access path.
10. Verify Socket.IO connection from test clients.
11. Verify call signaling events with authenticated users.

## iOS Internal Distribution

Preferred:
- TestFlight internal testing with named testers.

Requirements:
- Correct backend base URL.
- Camera and microphone permissions.
- Network permissions.
- Internal build notes include known limitations.
- No public App Store listing.

Smoke before invite:
- Signup/login.
- Chat text.
- Voice record/play.
- Story view.
- Audio/video call with Android tester.

## Android Internal Distribution

Preferred:
- Internal testing track or direct APK to named testers.

Requirements:
- Correct backend base URL.
- Camera and microphone permissions.
- Network permissions.
- Internal build notes include known limitations.
- No public Play Store listing.

Current hardening status:
- Android Gradle wrapper exists under `tared/apps/android`.
- `gradlew.bat assembleDebug` has passed on the local Windows environment after Android build tooling was installed.
- `local.properties` remains machine-specific and must not be committed.

Smoke before invite:
- Signup/login.
- Chat text.
- Voice record/play.
- Story view.
- Audio/video call with iOS tester.

## Rollback

Backend:
- Keep previous deploy artifact available.
- Migrations must be reviewed before release.
- Avoid destructive schema changes during 4-day alpha.

Mobile:
- Keep previous internal build available.
- Testers should be told which build number is current.

## Observability for Alpha

Minimum:
- Structured backend logs.
- Request IDs.
- Error logging for auth, media, realtime, calls.
- Health endpoint.

Do not claim enterprise observability in alpha.
