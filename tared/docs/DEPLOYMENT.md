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

Chosen internal alpha target:
- VPS with Docker Compose for API/Postgres/Redis/MinIO.
- Caddy HTTPS reverse proxy from `https://<alpha-domain>` to the API on port `4000`.
- This is for internal alpha smoke and 20 named testers only. It is not a production architecture.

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

Deployed alpha values:
- `NODE_ENV=production`
- `DATABASE_URL=postgresql://tared:<server-postgres-password>@postgres:5432/tared_alpha?schema=public` when API runs inside Docker Compose.
- `REDIS_URL=redis://redis:6379` when API runs inside Docker Compose.
- `MEDIA_STORAGE_DRIVER=s3`
- `S3_ENDPOINT=http://minio:9000` when API runs inside Docker Compose.
- `CORS_ALLOWED_ORIGINS` should list deployed HTTPS browser/admin origins. Native mobile clients usually send no `Origin` header.

Keep real server values in a server-only env file or host secret manager. Do not commit real domains, passwords, access keys, TURN credentials, or signing keys.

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

For a public VPS, keep Postgres, Redis, MinIO, and API ports private where possible. The Compose file exposes local-development ports by default; review firewall rules and host bindings before using it on a public server.

## VPS Docker Compose + Caddy Runbook

Use placeholders below. Do not commit real values.

Prerequisites:
- Ubuntu LTS VPS or equivalent Linux host.
- DNS `A` record for `<alpha-domain>` pointing at the VPS public IP.
- Firewall allows only `22`, `80`, and `443` publicly.
- API `4000`, Postgres `5432/5433`, Redis `6379/6380`, and MinIO `9000/9001` should not be public. Use firewall rules or private host bindings.
- Docker Engine and Docker Compose plugin installed.
- Git access to this repository.

Server setup:
```bash
sudo apt update
sudo apt install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
```

Reconnect SSH so the Docker group applies, then clone:
```bash
sudo mkdir -p /opt/tared-alpha
sudo chown -R "$USER:$USER" /opt/tared-alpha
cd /opt/tared-alpha
git clone <repo-url> babble
cd babble
git checkout wip/phase0-rebuild
```

Create a server-only env file or Compose override with real alpha values:
```bash
cat > /opt/tared-alpha/tared-api.env <<'EOF'
NODE_ENV=production
PORT=4000
DATABASE_URL=postgresql://tared:<server-postgres-password>@postgres:5432/tared_alpha?schema=public
SESSION_SECRET=<long-random-session-secret>
CORS_ALLOWED_ORIGINS=https://<alpha-domain>
REDIS_URL=redis://redis:6379
MEDIA_STORAGE_DRIVER=s3
S3_ENDPOINT=http://minio:9000
S3_REGION=us-east-1
S3_BUCKET=tared-alpha-media
S3_ACCESS_KEY_ID=<server-minio-access-key>
S3_SECRET_ACCESS_KEY=<server-minio-secret-key>
S3_FORCE_PATH_STYLE=true
WEBRTC_STUN_URLS=stun:stun.l.google.com:19302
WEBRTC_TURN_URLS=
WEBRTC_TURN_USERNAME=
WEBRTC_TURN_CREDENTIAL=
RATE_LIMIT_AUTH=20/minute
RATE_LIMIT_MESSAGES=120/minute
RATE_LIMIT_MEDIA=30/minute
RATE_LIMIT_SIGNALING=120/minute
EOF
chmod 600 /opt/tared-alpha/tared-api.env
```

Update the server-only Compose override to point the API service at that env file and use matching Postgres/MinIO credentials. Keep that override out of git.

Start data services:
```bash
docker compose -f tared/docker-compose.yml up -d postgres redis minio minio-init
docker compose -f tared/docker-compose.yml ps
```

Run migrations before exposing the API:
```bash
docker compose -f tared/docker-compose.yml run --rm api npm run prisma:migrate:deploy
```

Start API:
```bash
docker compose -f tared/docker-compose.yml up -d api
docker compose -f tared/docker-compose.yml ps
curl -fsS http://localhost:4000/v2/health
curl -fsS http://localhost:4000/v2/health/ready
```

Caddy option using Docker host networking:
```bash
docker volume create tared-caddy-data
docker volume create tared-caddy-config
docker run -d --name tared-caddy --restart unless-stopped \
  --network host \
  -v tared-caddy-data:/data \
  -v tared-caddy-config:/config \
  caddy:2 \
  caddy reverse-proxy --from https://<alpha-domain> --to http://127.0.0.1:4000
```

Verify HTTPS:
```bash
curl -fsS https://<alpha-domain>/v2/health
curl -fsS https://<alpha-domain>/v2/health/ready
```

Do not put MinIO console, Postgres, Redis, or the raw API port on the public internet for tester release. Caddy should be the public entrypoint.

## Backend Release Steps

1. Provision VPS, DNS, Docker, and firewall.
2. Clone repo and check out `wip/phase0-rebuild`.
3. Create server-only env/override files with real Postgres, MinIO, session, and optional TURN values.
4. Start Postgres, Redis, MinIO, and MinIO bucket init.
5. Review the committed initial Prisma migration.
6. Run `npm run prisma:migrate:deploy` against the alpha database.
7. Start backend API.
8. Start or verify Caddy HTTPS reverse proxy.
9. Verify `/v2/health`.
10. Verify `/v2/health/ready` returns `ready` only with database access.
11. Run the backend HTTP smoke test from a local machine:
    ```powershell
    cd tared/apps/api
    $env:TARED_ALPHA_BASE_URL="https://<alpha-domain>"
    $env:TARED_ALPHA_TEST_PASSWORD="replace-with-temporary-smoke-password"
    $env:TARED_ALPHA_TEST_EMAIL_PREFIX="tared-alpha-smoke"
    npm.cmd run smoke:alpha
    ```
12. Verify media upload/access path in the smoke output. The private GIF upload/download check exercises the configured media storage backend.
13. Verify Socket.IO connection from test clients through HTTPS/WSS.
14. Verify call signaling events with authenticated users.
15. Verify configured STUN/TURN values are returned in call setup and work on real networks.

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
