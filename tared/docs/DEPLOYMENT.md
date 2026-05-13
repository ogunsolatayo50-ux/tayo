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
- Redis-ready configuration. Redis is optional in Phase 1 unless a Redis-backed adapter/rate limiter is added.
- S3-compatible private media storage configuration. `MEDIA_STORAGE_DRIVER=s3` is recommended for tester deployment; `local` is single-instance/local-alpha only.
- HTTPS endpoint.

Local/dev:
- Docker Compose for PostgreSQL, Redis, MinIO, and an API service.

## Environment Variables

Backend:
- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- `SESSION_SECRET`

Optional/config-ready:
- `CORS_ALLOWED_ORIGINS` comma-separated browser origins. Wildcard CORS is blocked in production.
- `REDIS_URL`
- `MEDIA_STORAGE_DRIVER`
- `S3_ENDPOINT`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `S3_FORCE_PATH_STYLE`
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
- `api`
- `postgres`
- `redis`
- `minio`

Volumes:
- PostgreSQL data.
- MinIO data.
- API node modules.
- Local alpha media storage when `MEDIA_STORAGE_DRIVER=local`.

Health checks:
- PostgreSQL readiness.
- Redis readiness.
- MinIO readiness.
- Backend `/v2/health/ready`.

Important:
- The API service does not fake migration readiness. Review committed migrations before deployment, then run `npm run prisma:migrate:deploy` against the target database.
- `MEDIA_STORAGE_DRIVER=s3` stores private media in S3-compatible object storage and still serves bytes only through authenticated backend media endpoints.
- `MEDIA_STORAGE_DRIVER=local` stores private media under the API `.tared-media` folder and is not suitable for multi-instance or ephemeral deployments.
- Docker Compose includes a MinIO bucket init service for the local `tared-alpha-media` bucket.
- The initial migration was smoke-tested against local Docker Postgres with `prisma migrate dev`, `prisma migrate status`, and `prisma migrate deploy`.

## Backend Release Steps

1. Provision PostgreSQL.
2. Review the committed initial Prisma migration.
3. Run `npm run prisma:migrate:deploy` against the alpha database.
4. Provision S3-compatible bucket and set `MEDIA_STORAGE_DRIVER=s3`, or explicitly accept local alpha media storage for a single-instance closed test.
5. Configure Redis URL or documented disabled alpha mode.
6. Set environment variables.
7. Start backend.
8. Verify `/v2/health`.
9. Verify `/v2/health/ready` returns `ready` only with database access.
10. Run the backend HTTP smoke test:
    ```powershell
    cd tared/apps/api
    $env:TARED_ALPHA_BASE_URL="https://alpha-api.example.com"
    $env:TARED_ALPHA_TEST_PASSWORD="replace-with-temporary-smoke-password"
    $env:TARED_ALPHA_TEST_EMAIL_PREFIX="tared-alpha-smoke"
    npm.cmd run smoke:alpha
    ```
11. Verify media upload/access path in the smoke output. The private GIF upload/download check exercises the configured media storage backend.
12. Verify Socket.IO connection from test clients.
13. Verify call signaling events with authenticated users.
14. Verify configured STUN/TURN values are returned in call setup and work on real networks.

The HTTP smoke test creates temporary synthetic users. It covers liveness/readiness, signup/login, `/v2/me`, user search, direct conversations, text messages, reactions, private GIF upload/download through the configured private storage driver with unauthorized access rejection, call create/get/accept/reject/end, and ICE server config presence.

## Private Media Storage

Tared alpha supports two private media storage drivers:
- `MEDIA_STORAGE_DRIVER=local`: stores bytes under the API process `.tared-media` folder. Use only for local development or a deliberately single-instance closed test.
- `MEDIA_STORAGE_DRIVER=s3`: stores bytes in an S3-compatible bucket using backend-generated object keys. Use this for internal tester deployment.

Required S3-mode variables:
- `S3_ENDPOINT`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `S3_FORCE_PATH_STYLE` for MinIO/path-style endpoints when needed.

Private media is never exposed as public object URLs. Clients continue to upload through the existing authenticated API completion endpoint and download through `GET /v2/media/:mediaId`. Direct-to-S3 upload is deferred until after alpha.

Known alpha tradeoff: if S3 upload succeeds and the subsequent database update fails, an orphaned object can remain. This is accepted for internal alpha and should be cleaned with a later reconciliation job before production claims.

Socket.IO smoke testing remains manual until a client dependency is added. Use two authenticated test sessions and verify:
- Connect to `/v2/realtime` with `auth.token`.
- Emit `client:hello` and receive `server:ready`.
- Emit `client:conversation.join` for a shared conversation.
- Send a message over HTTP and confirm the joined peer receives `server:message.created`.
- Emit `client:call.offer`, `client:call.answer`, `client:call.ice_candidate`, and `client:call.media_state` only after an accepted call; confirm the peer receives the corresponding `server:call.*` events.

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
- Android native WebRTC source/build verification has passed.
- iOS native WebRTC source is committed, but Mac/Xcode build verification is still pending.
- Backend Phase 1 deployment hardening includes local-dev-friendly CORS config with production wildcard blocking, request IDs, basic security headers, bounded JSON body parsing, global request validation, in-memory rate limiting, database readiness checks, and a committed initial Prisma migration that was smoke-tested locally.
- S3/MinIO private media storage is implemented, but must be smoke-tested against the target alpha bucket before 20 testers.
- Redis and TURN remain configuration-ready until code paths and real-network smoke tests prove them.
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
