# Running Babble locally

Quick reference for resuming work after a break.

## 1. Start infrastructure

```powershell
docker-compose up -d postgres redis elasticsearch
```

Postgres is published on **port 5433** on the host (5432 is occupied by a
native Windows PostgreSQL service on this machine — see `docker-compose.yml`).
Inside the docker network it's still on `5432`.

## 2. Start the API

The API now runs from the prebuilt `dist/` rather than `nest start --watch`
because the watcher exhausts heap on this Windows machine.

```powershell
# One-time after pulling: rebuild
npm run build --workspace=apps/api

# Run
node apps/api/dist/main.js
```

The first run will auto-apply migrations:
- `1704067200000-InitialSchema` — users, chats, messages, chat_members, reactions
- `1704067201000-AddPasswordHash` — adds `users.password_hash`

Endpoints:
- `GET  /health`                          → `{"status":"ok"}`
- `POST /api/v1/auth/register`            → returns access + refresh tokens
- `POST /api/v1/auth/login`               → identifier (username or phone) + password
- `POST /api/v1/auth/refresh`
- `GET  /api/v1/auth/me`                  → JWT-protected
- `GET|POST /api/v1/users[…]`
- `GET|POST /api/v1/chats[…]`
- `GET|POST /api/v1/chats/:id/members[…]`
- `GET|POST /api/v1/chats/:chatId/messages[…]`
- `GET|POST|DELETE /api/v1/messages/:id/reactions[…]`
- `WS   /realtime` (Socket.IO; auth via `auth.token` handshake)

## 3. Start the web app

```powershell
# One-time after pulling: rebuild
npm run build --workspace=apps/web

# Run (production mode)
node node_modules/next/dist/bin/next start -p 3000 --dir apps/web

# Or dev mode
npm run dev --workspace=apps/web
```

Open http://localhost:3000 → register an account → sign in → you'll land on
`/chats`. Open http://localhost:3000 in a second browser/incognito window to
register a second account, then use the **+** button in the sidebar to start
a DM.

## 4. Smoke tests

```powershell
# REST end-to-end (register, DM, message, react)
pwsh -File apps/api/test/smoke.ps1

# Socket.IO real-time delivery
node apps/api/test/socket-smoke.js
```

Both should print `✓✓✓ ALL CHECKS PASSED` (or similar) at the end.

## 5. Troubleshooting

**"password authentication failed for user postgres"** — The native Windows
postgres service is binding 5432 ahead of Docker. We've moved Docker to 5433
on the host; if you ever revert that, stop the Windows service first:
```powershell
Stop-Service postgresql-x64-18
```

**API won't start, heap allocation errors** — `nest start --watch` runs out
of memory on this machine. Use the prebuilt `dist/main.js` workflow above.

**Web build fails with React 18 vs 19 mismatch** — `package.json` (root) has
an `overrides` block pinning react/react-dom to 18.2.0. Don't bump these
unless mobile (Expo) gets updated to a React 19-compatible version.

**Migrations fail with "relation already exists"** — Old `init-db.sql` was
mounted into the postgres container in earlier iterations of
`docker-compose.yml`. We removed that mount. If you have an old volume:
```powershell
docker-compose down -v
docker-compose up -d postgres redis elasticsearch
```

## 6. Next phase

Phase 1 status: **complete**. Auth, chats, messages, reactions, and Socket.IO
real-time messaging all work end-to-end with the web frontend.

Phase 2 candidates:
- Voice messages with Whisper transcription
- Avatar uploads via MinIO
- Push notifications
- Signal Protocol prekey exchange (E2EE)
- Mobile (Expo) UI parity
