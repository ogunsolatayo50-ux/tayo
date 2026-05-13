# Running Babble Locally

Quick reference for resuming work after a break.

---

## Prerequisites

- Docker Desktop running
- Node.js 20 installed
- `npm install --legacy-peer-deps` run at repo root

---

## 1. Start infrastructure

```bash
# Option A — using Make (recommended)
make up

# Option B — raw docker-compose
docker-compose up -d postgres redis elasticsearch
```

**Port map** — all services on these host ports:

| Service       | Host port | Notes |
|---------------|-----------|-------|
| PostgreSQL 15 | **5434**  | 5432 = native Windows pg; 5433 = tared-postgres |
| Redis 7       | 6379      | |
| Elasticsearch | 9200      | |
| MinIO API     | 9000      | S3-compatible |
| MinIO Console | 9001      | |
| Prometheus    | 9090      | |
| Grafana       | **3003**  | login: admin / admin |
| Loki          | 3100      | log aggregation |
| Babble API    | 3001      | run as Node process in dev |
| Babble Web    | 3000      | run as Next.js in dev |

> ⚠️  **Port 5434** — Postgres is on 5434 on this machine. Port 5432 is occupied
> by a native Windows PostgreSQL service, and 5433 by tared-postgres.
> The `.env` and `apps/api/.env` are already set to `DATABASE_PORT=5434`.

---

## 2. Start the API

```bash
# Option A — using Make
make dev-api        # builds if needed, then starts

# Option B — manual
cd apps/api
npm run build       # or use pre-built: node dist/main.js
node dist/main.js
```

> **Why not `nest start --watch`?**  
> Watch mode exhausts heap on this machine. Use the pre-built `dist/main.js` workflow.

On first boot, TypeORM auto-runs pending migrations:
- `1704067200000-InitialSchema` — all 5 tables + indexes
- `1704067201000-AddPasswordHash` — `users.password_hash` column

**Verify API is up:**
```bash
curl http://localhost:3001/health   # → {"status":"ok"}
```

---

## 3. Start the Web app

```bash
# Dev (hot-reload)
npm run dev --workspace=apps/web

# Production build
npm run build --workspace=apps/web
node node_modules/next/dist/bin/next start --dir apps/web -p 3000
```

Open http://localhost:3000

---

## 4. Common Make targets

```bash
make help         # list all targets
make up           # start postgres + redis + elasticsearch
make down         # stop all containers
make reset-db     # wipe postgres volume and recreate (clean slate)
make build        # compile API + Web TypeScript
make smoke        # run full e2e smoke test (API must be running)
make clean        # stop + wipe ALL docker volumes
make docker-build # build babble-api:local and babble-web:local images
```

---

## 5. Smoke tests

```bash
# REST + Socket.IO end-to-end (30 checks)
node apps/api/test/full-smoke.js

# PowerShell quick REST smoke
pwsh -File apps/api/test/smoke.ps1

# Via Make
make smoke
```

All should print `30 passed, 0 failed`.

---

## 6. Monitoring (optional)

Start the full monitoring stack:

```bash
docker-compose up -d prometheus grafana loki promtail
```

| URL | What |
|-----|------|
| http://localhost:9090 | Prometheus — query metrics |
| http://localhost:3003 | Grafana — dashboards (admin/admin) |
| http://localhost:3100 | Loki — log query API |

Grafana auto-provisions Prometheus and Loki datasources on first boot
(see `infra/monitoring/grafana/provisioning/`).

---

## 7. Git hooks (one-time setup)

```bash
./infra/scripts/setup-hooks.sh
```

Installs:
- **pre-commit** — blocks tared/ edits, blocks `.env` commits, warns on secrets
- **commit-msg** — enforces conventional commit format (`feat(scope): desc`)

---

## 8. Troubleshooting

**`password authentication failed for user "postgres"`**  
Port conflict — check `DATABASE_PORT` in `.env` and `apps/api/.env` is `5434`.

**`port is already allocated` on docker-compose up**  
Another container owns the port. Check with `docker ps -a | grep 5434`.

**API won't start — heap allocation errors**  
`nest start --watch` runs out of memory. Use `node apps/api/dist/main.js`.

**Web build fails with React 18 vs 19 mismatch**  
Root `package.json` has `overrides` pinning react/react-dom to 18.2.0 (Expo constraint).
Don't bump React version without also bumping the Expo SDK.

**Migrations fail with "relation already exists"**  
Old `init-db.sql` was mounted in a previous iteration. If you have a stale volume:
```bash
make reset-db
```

---

## 9. Next Phase

**Phase 1 (complete):** Auth, Chats, Messages, Socket.IO real-time, Web UI
- REST: register/login/refresh/me, CRUD for chats + messages + reactions
- WebSocket `/realtime`: send messages, typing indicators, presence, reactions
- Web: login/register, chat list + view, reactions, group creation, user search

**Phase 2 candidates:**
- Voice messages with Whisper transcription
- Avatar/media uploads via MinIO
- Signal Protocol prekey exchange (E2EE)
- Push notifications (device token → FCM/APNs)
- Mobile (Expo) UI parity
