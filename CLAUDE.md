# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> For full agent guidance, conventions, and invariants see `AGENTS.md`. This file summarises what Claude Code needs for day-to-day work.

## Project

Babble is a real-time messaging app. Two independent apps share no workspace root:

- `apps/web` — Next.js 16 / React 19 frontend (App Router, TypeScript strict, Tailwind CSS 3)
- `apps/api` — NestJS 11 backend (TypeScript strict, Prisma 7 / PostgreSQL, Socket.IO, JWT auth)

Install and run commands must be issued from each app directory individually.

## Commands

**Start infrastructure:**
```bash
docker compose up -d postgres
```

**Dev servers:**
```bash
cd apps/web && npm run dev       # Next.js on :3000
cd apps/api && npm run start:dev # NestJS on :4000
```

**Lint & typecheck:**
```bash
cd apps/web && npm run lint && npx tsc --noEmit --pretty false
cd apps/api && npm run lint && npx tsc --noEmit --pretty false
```

**Test (API only; web has no test script):**
```bash
cd apps/api && npm run test                  # unit tests
cd apps/api && npm run test:e2e              # e2e tests
cd apps/api && npm run test -- --testPathPattern=<file>  # single file
```

**Build:**
```bash
cd apps/web && npm run build
cd apps/api && npm run build
```

**Prisma (run from `apps/api`):**
```bash
npx prisma migrate dev --name <name>
npx prisma migrate deploy
npx prisma generate
```

## Architecture

### Frontend

- **Routing:** `src/app/` uses Next.js App Router. Key routes: `dashboard`, `chats/[chatId]`, `profile`, `settings`.
- **API access:** always use `apiFetch` from `src/lib/api.ts` for JSON calls; use `apiUrl` for raw fetch (multipart, secured media). Both resolve through `NEXT_PUBLIC_API_BASE_URL`.
- **Auth state:** `localStorage` keys `babbleCurrentUser` and `babbleAccessToken`.
- **Realtime:** `ChatConversationClient.tsx` owns messaging, typing, presence, and call signaling over one Socket.IO connection. `CallProvider.tsx` opens a separate global Socket.IO connection for incoming call notifications.
- **Settings:** `AppSettingsProvider` reads/writes user settings and applies `data-theme-code`, `data-profile-frame-style`, `data-chat-background-theme`, `lang`, and `dir` to the document root.

### Backend

- **Module layout:** each feature is a NestJS module under `src/modules/` — `auth`, `users`, `chats`, `messages`, `media`, `stories`, `calls`.
- **DB access:** only through `PrismaService`; the schema is at `apps/api/prisma/schema.prisma`.
- **Chat membership gate:** call `ChatsService.assertUserIsChatMember` before any chat/message/media operation.
- **Socket.IO gateway:** `MessagesGateway` handles all realtime events. It verifies JWT on handshake and stores identity on `client.data` — never trust client-supplied `userId`/`fromUserId`.
- **Call signaling:** always call `CallsService.getSignalableSessionForUser` before forwarding any `call:*` event.
- **Media:** public avatars served statically from `uploads/`; private message/story media streamed through authenticated `GET /media/messages/:storageKey` and `GET /media/stories/:storageKey`.
- **Discovery shape:** `GET /users` and `GET /users/phone/:phoneNumber` must return only `id`, `fullName`, `phoneNumber`, `username`, `bio`, `avatarUrl`.

### Realtime contract

Socket.IO event names are a shared contract — changing either side without the other breaks the app:

`newMessage`, `messagesSeen`, `messageReceiptsUpdated`, `messageReactionsUpdated`, `messageUpdated`, `presenceUpdate`, `typingStart`, `typingStop`, `call:ring`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:accept`, `call:reject`, `call:end`

## Key Invariants

- **Never** swap secured media endpoints for public static links.
- **Never** expose settings, push subscriptions, or identity-key fields from user discovery routes.
- **Never** forward socket events without membership and session checks.
- **Never** hand-edit Prisma migration history after it has been applied.
- When changing settings, update frontend option lists/types **and** backend DTO validation/schema defaults together.
- When changing Prisma schema, add a migration and check all affected service include/select shapes.

## UI Conventions

- Tailwind utility classes; no custom theme extensions.
- Accent colour: `#2A9FD6`. Soft borders, white panels, rounded cards/modals, neutral grays.
- Icons: `lucide-react`.
- Add i18n strings via `useI18n` wherever the surrounding component already uses it.

## Environment Variables

Frontend (`.env.local`): `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`

Backend (`.env`): `DATABASE_URL` (required), `JWT_SECRET` (required in production), `PORT`, `CORS_ORIGINS`, `REDIS_HOST`/`REDIS_PORT`, `VAPID_*`, `OPENAI_API_KEY`, upload-limit and image-optimization vars — see `apps/api/.env.example` for the full list.
