# Tared Native Alpha

Tared is a native iOS and Android messaging app with the promise of unladen communication: no ads, no behavioral tracking, and no unnecessary bloat.

This repository area currently contains the approved planning docs plus the backend/database foundation scaffold.

## Backend Foundation

Path: `tared/apps/api`

Included:
- NestJS API scaffold.
- Strict TypeScript config.
- Prisma schema for PostgreSQL.
- E2EE-ready user/device/key/message/media/call data model.
- Redis-ready configuration placeholder.
- Health endpoint at `/v2/health`.
- Empty domain modules for auth, users, devices, keys, conversations, messages, media, stories, and calls.

Not included yet:
- Product feature implementations.
- Full Signal-grade E2EE.
- Voice, calls, stories, or media upload flows.
- iOS or Android app scaffolds.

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

The scaffold keeps all feature modules empty until the next approved Day-1/Day-2 task.
