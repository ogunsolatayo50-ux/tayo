# AGENTS.md

Guidance for Codex and other coding agents working in this repository.

## Project Purpose

Babble is a real-time messaging app with phone-number login, direct and group chats, message receipts, reactions, saved messages, private media attachments, stories, profile/settings customization, AI-assisted avatar generation, push notifications, and voice/video call signaling.

The product goal is a calm, modern chat experience with expressive profile/story features and enough realtime behavior to feel like a live messenger.

## Repository Layout

- `apps/web`: Next.js frontend.
- `apps/api`: NestJS backend.
- `docker-compose.yml`: local Postgres service only.
- `nginx.conf`: simple reverse proxy/load balancer for API websocket/HTTP traffic.
- Root is not currently an npm workspace; install and run commands from each app directory.

## Frontend

Framework and runtime:

- Next.js `16.2.3` with App Router.
- React `19.2.4`.
- TypeScript with `strict: true`.
- Tailwind CSS 3 utilities.
- `lucide-react` for most icons.
- `socket.io-client` for realtime messaging/calls.
- `simple-peer` for WebRTC call peer connections.
- `wavesurfer.js` is available for audio UI.

Important folders:

- `apps/web/src/app`: routes and route layouts.
  - `page.tsx`: public marketing/root page; it must not fetch real user directory data without auth.
  - `login`, `signup`, `verify`: auth flow screens.
  - `dashboard`, `profile`, `settings`, `chats`, `chats/[chatId]`: main app routes.
- `apps/web/src/components/auth`: auth providers/guards and shared auth UI.
- `apps/web/src/components/layout`: `AppShell`, `Topbar`, `Sidebar`.
- `apps/web/src/components/chat`: chat list, conversation client, message/media UI, profile/shared-content sidebars, user pickers.
- `apps/web/src/components/calls`: global call notification/provider logic.
- `apps/web/src/components/profile`: profile panel, avatar upload, AI avatar studio.
- `apps/web/src/components/settings`: app settings provider and option definitions.
- `apps/web/src/components/i18n`: small dictionary-based i18n provider.
- `apps/web/src/components/stories`: stories dock, create modal, viewer, story API helpers.
- `apps/web/src/components/ui`: small reusable UI atoms such as `UserAvatar`.
- `apps/web/src/lib`: API and browser storage helpers.
- `apps/web/public`: static assets, service worker, logo/icons.

Frontend conventions:

- Client-heavy components use `"use client"` at the top.
- Use `@/` imports for files under `src`.
- Use `apiFetch` from `src/lib/api.ts` for normal JSON API calls so bearer auth and base URL behavior stay consistent.
- Use `apiUrl` when a raw `fetch` is required, especially multipart uploads or secured media fetches.
- Frontend HTTP requests, Socket.IO connections, and backend-generated local media URLs are all resolved through `NEXT_PUBLIC_API_BASE_URL` via `src/lib/api.ts`.
- Local direct API development defaults to `http://localhost:4000`; `http://localhost:8080` is only for the optional nginx proxy in `nginx.conf`.
- Auth state is stored in `localStorage` keys `babbleCurrentUser` and `babbleAccessToken`.
- Call handoff state is stored in `sessionStorage` keys such as `babble:pending-call` and `babble:pending-call-signals:*`.
- Settings are loaded through `AppSettingsProvider`; it writes `data-theme-code`, `data-profile-frame-style`, `data-chat-background-theme`, `lang`, and `dir` on the document root.

## Backend

Framework and runtime:

- NestJS `11`.
- TypeScript with `strict: true`.
- Prisma `7` with PostgreSQL through `@prisma/adapter-pg`.
- Passport JWT for protected routes.
- Socket.IO gateways for realtime events.
- Multer plus Sharp for uploads/media processing.

Important folders:

- `apps/api/src/main.ts`: Nest bootstrap, global validation pipe, CORS, port.
- `apps/api/src/app.module.ts`: root module, static serving from `uploads`, module imports.
- `apps/api/src/prisma`: Prisma module/service. `PrismaService` requires `DATABASE_URL`.
- `apps/api/src/modules/auth`: signup/login and JWT strategy.
- `apps/api/src/modules/users`: user profile, settings, push subscriptions, avatar upload, AI avatar generation.
- `apps/api/src/modules/chats`: direct/group chat creation and membership checks.
- `apps/api/src/modules/messages`: messages, uploads, receipts, reactions, saves, websocket gateway.
- `apps/api/src/modules/media`: authenticated private media streaming for message/story media.
- `apps/api/src/modules/stories`: story creation, viewing, deletion.
- `apps/api/src/modules/calls`: persisted call sessions and a legacy/simple calls gateway under `calls/calls`.
- `apps/api/prisma`: schema and migrations.

Backend conventions:

- Controllers should stay thin and delegate business rules to services.
- Use DTOs with `class-validator`; global `ValidationPipe` has `whitelist`, `forbidNonWhitelisted`, and `transform` enabled.
- Protected routes use `@UseGuards(AuthGuard('jwt'))`; unauthenticated public routes should be limited to intentionally public flows such as signup/login.
- `GET /users` and `GET /users/phone/:phoneNumber` are authenticated discovery routes. They must return the safe discovery shape only: `id`, `fullName`, `phoneNumber`, `username`, `bio`, and `avatarUrl`. Do not expose settings, identity-key backup fields, push subscriptions, timestamps, or full Prisma user rows from discovery.
- Always check chat membership with `ChatsService.assertUserIsChatMember` before returning or mutating chat/message media.
- Keep websocket event names synchronized with the frontend listeners in `ChatConversationClient.tsx` and `CallProvider.tsx`.

## Database and Migrations

Database:

- PostgreSQL.
- `docker-compose.yml` starts Postgres 16 on host port `5433`, with database/user/password `babble`.
- Prisma schema: `apps/api/prisma/schema.prisma`.
- Prisma config: `apps/api/prisma.config.ts`.
- Migrations live in `apps/api/prisma/migrations`.

Important models:

- `User`, `UserSettings`
- `Chat`, `ChatMember`
- `Message`, `MessageReceipt`, `MessageReaction`, `SavedMessage`
- `Story`, `StoryView`
- `PushSubscription`
- `CallSession`

Migration workflow:

- Run Prisma commands from `apps/api`.
- Use `npx prisma migrate dev --name <name>` for local schema changes.
- Use `npx prisma migrate deploy` to apply existing migrations.
- Use `npx prisma generate` after schema/client changes if needed.
- Do not hand-edit generated Prisma client files or migration history after it has been applied/shared.

## Authentication

- Auth is phone-number based and currently passwordless.
- `POST /auth/signup` creates or returns a user by phone number and creates default settings.
- `POST /auth/login` finds a user by phone number.
- JWT payload includes `sub`, `fullName`, and `phoneNumber`.
- The frontend stores the token in `localStorage` and sends it as `Authorization: Bearer <token>` when `apiFetch(..., { auth: true })` is used.
- JWT config is centralized in `apps/api/src/modules/auth/jwt.config.ts`.
- `JWT_SECRET` is required in production. In non-production, missing `JWT_SECRET` falls back to the historical local development secret and logs a warning.
- `JWT_EXPIRES_IN` controls token lifetime and defaults to `7d` when omitted.
- There are identity-key backup fields on `User` (`publicIdentityKey`, encrypted backup/salt/kdf/version/timestamp). Preserve these fields and payload compatibility.

## Storage and Media

Public avatar storage:

- `POST /users/avatar` uses Multer memory storage, validates JPG/JPEG, PNG, or WEBP only, converts accepted images to WebP with Sharp, and writes UUID filenames under `apps/api/uploads`.
- `ServeStaticModule` exposes `process.cwd()/uploads` at `/uploads`.
- Avatar URLs are built from backend `PUBLIC_UPLOADS_BASE_URL`, defaulting to `http://localhost:4000/uploads`.
- `MAX_AVATAR_UPLOAD_MB` controls the avatar upload size limit and defaults to `5`.
- `profilePhotoPrivacy` is enforced by filtering `avatarUrl` from app responses. Return `avatarUrl: null` when hidden, and keep `/users/me` and other self-facing profile/avatar flows unfiltered. `contacts` means users who share at least one direct or group chat. This does not make already-known public `/uploads` URLs private; old copied avatar URLs remain fetchable because avatars are still public static files.

Private message/story media:

- Message uploads go through `POST /messages/upload` with memory storage.
- Files are validated by MIME type and extension, stored under `private-uploads/messages`, and streamed through authenticated `GET /media/messages/:storageKey`.
- Message upload MIME types must match their extensions. GIF messages remain supported, but uploaded GIF bytes must start with a `GIF87a` or `GIF89a` header.
- Deleted messages must not stream media, even if a stale row still has `mediaStorageKey` set.
- Story images are stored under `private-uploads/stories` and streamed through authenticated `GET /media/stories/:storageKey`.
- Story uploads accept JPG/JPEG, PNG, and WEBP only; MIME type and extension must match before the image is converted to WebP.
- If a message/story private file is written but the DB row create fails, delete the new file best-effort and preserve the original DB error.
- Deleting media messages and stories must make the DB row inaccessible first, then delete the private file best-effort; cleanup failures are logged and must not fail the user-facing delete operation.
- Expired stories are hidden by query/media access filters. `StoriesService.cleanupExpiredStories()` is an explicit cleanup path that marks expired non-deleted stories inaccessible first, then deletes physical story media best-effort. There is no scheduler/cron wired for this yet.
- Private media reads/deletes and public avatar read/write paths use root containment checks before touching the filesystem.
- Images are optimized to WebP with Sharp, bounded by `IMAGE_MAX_WIDTH`, `IMAGE_MAX_HEIGHT`, and `IMAGE_QUALITY`.
- Media access is membership-gated. Do not replace secured media endpoints with public static links.
- `.gitignore` excludes `uploads/` and `private-uploads/`; do not commit uploaded/generated user media.

AI avatar generation:

- `POST /users/avatar/artify` calls the OpenAI Images API from `users/ai-avatar.service.ts`.
- Generated avatars are saved under public uploads and later accepted via `POST /users/avatar/artify/save`.
- Requires `OPENAI_API_KEY` if that feature is exercised.

## Realtime and Calls

Primary gateway:

- `apps/api/src/modules/messages/gateway/messages.gateway.ts`.
- Uses Socket.IO JWT handshake auth. Browser clients send the access token in `auth.token`; the gateway verifies it with the same `JWT_SECRET` used by HTTP auth and stores `userId`, `fullName`, and `phoneNumber` on `client.data`.
- Uses the shared `CORS_ORIGINS` allow-list from `apps/api/src/config/cors.config.ts`, matching HTTP CORS defaults for local development.
- Attempts Redis adapter setup using `REDIS_HOST` and `REDIS_PORT`; failure is logged and the process continues.
- Handles room joins, user registration, presence, typing, message broadcasts, message receipts/reactions/updates, call signaling, and incoming-call push notifications.
- Live `presenceUpdate` events include `{ userId, userName, isOnline }` and are filtered by `lastSeenPrivacy`: `everyone` broadcasts to authenticated sockets, `contacts` sends only to users who share a direct or group chat, and `nobody` sends to no other users. There is no persisted historical last-seen timestamp; `lastSeenPrivacy` currently controls live online/offline presence only.
- `registerUser`, presence, typing, and call signaling must derive identity from `client.data`; do not trust `userId`, `fromUserId`, or `userName` values supplied by socket clients.
- `joinChat`, typing events, and call signaling must keep using `ChatsService.assertUserIsChatMember` and call-session checks before joining rooms or forwarding signals.
- Socket call signaling must use `CallsService.getSignalableSessionForUser` before forwarding any `call:*` event. Do not forward signals for terminal or expired sessions, and do not trust client-provided sender identity.

Frontend realtime:

- `ChatConversationClient.tsx` opens a Socket.IO websocket to `API_BASE_URL`, passes `auth: { token: accessToken }`, emits `registerUser`, `joinChat`, `userOnline`, typing events, and call events.
- `CallProvider.tsx` opens a separate global Socket.IO connection with the same Socket.IO auth token for incoming call notifications outside a chat route.
- Keep event names stable: `newMessage`, `messagesSeen`, `messageReceiptsUpdated`, `messageReactionsUpdated`, `messageUpdated`, `presenceUpdate`, `typingStart`, `typingStop`, `call:ring`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:accept`, `call:reject`, `call:end`.

Calls:

- `apps/api/src/modules/calls` persists call sessions in `CallSession`.
- WebRTC signaling is coordinated through the messages gateway and frontend `simple-peer`.
- Call IDs are client-generated but may only be reused for the same still-ringing, unexpired session. Closed, expired, or different call sessions must reject reused IDs.
- Signaling matrix: `call:ring` is caller-only while ringing; `call:offer` is caller-only while ringing or accepted; `call:accept` and `call:answer` are receiver-only while accepted; `call:ice-candidate` is either participant while accepted; `call:reject` and `call:end` are either participant while active. Expired ringing or accepted calls must be marked expired and must not signal.
- The old unauthenticated simple `CallsGateway` was removed. Do not add a separate call gateway unless it uses the same JWT handshake, participant checks, status checks, and event contract as `MessagesGateway`.

Push notifications:

- Service worker: `apps/web/public/sw.js`.
- Frontend needs `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- Backend needs `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and optional `VAPID_SUBJECT`.
- Push subscriptions are stored in `PushSubscription`.

## UI Styling and Components

- Styling is mostly Tailwind utility classes with explicit hex colors.
- Global base styles and theme backgrounds live in `apps/web/src/app/globals.css`.
- Tailwind config has no custom theme extensions yet.
- Prefer existing component patterns and sizes rather than introducing a new design system.
- Existing UI uses soft borders, white panels, rounded cards/modals, and neutral grays with `#2A9FD6` as the main accent.
- Use `lucide-react` icons when adding normal buttons or controls.
- Keep text i18n-aware where the surrounding component already uses `useI18n`.

Important reusable components/providers:

- `AuthProvider`, `AuthGuard`, `GuestGuard`
- `AppSettingsProvider`, `I18nProvider`, `CallProvider`
- `AppShell`, `Topbar`
- `ChatList`, `ChatPreview`, `ChatsPageClient`, `ChatConversationClient`
- `MessageBubble`, `SecureMediaPreview`, `SharedContentSidebar`, `ProfileSidebar`
- `UserSearchList`, `CreateChatForm`, `GroupUserPicker`
- `StoriesDock`, `CreateStoryModal`, `StoryViewerModal`, `FrameSurface`
- `MainUserProfilePanel`, `AvatarUpload`, `AIAvatarStudio`
- `UserAvatar`

## Environment Variables

Frontend (`apps/web/.env.local`):

- `NEXT_PUBLIC_API_BASE_URL`: browser-visible API base URL for HTTP and Socket.IO. Source default is `http://localhost:4000`. Set it to `http://localhost:8080` only when intentionally using the nginx proxy.
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: browser push subscription public key.

Backend (`apps/api/.env`):

- `DATABASE_URL`: required by Prisma service and Prisma CLI.
- `PORT`: API port, default `4000`.
- `CORS_ORIGINS`: comma-separated allowed frontend origins; default `http://localhost:3000,http://localhost:3001`.
- `REDIS_HOST`, `REDIS_PORT`: optional Socket.IO Redis adapter target.
- `MEDIA_MESSAGE_BASE_URL`: default `http://localhost:4000/media/messages`.
- `MEDIA_STORY_BASE_URL`: default `http://localhost:4000/media/stories`.
- `PUBLIC_UPLOADS_BASE_URL`: default `http://localhost:4000/uploads`.
- `MAX_AVATAR_UPLOAD_MB`: public avatar upload limit, default `5`.
- `MAX_UPLOAD_MB`: storage service max message upload size, default `100`.
- `MAX_MESSAGE_FILE_SIZE_MB`: optional Multer message upload override. If omitted, the controller uses `MAX_UPLOAD_MB`; if both are omitted, the default is `100`.
- `MAX_STORY_IMAGE_MB`: story image upload limit, default `15`.
- `MAX_AI_AVATAR_UPLOAD_MB`: AI avatar upload limit, default `10`.
- `IMAGE_MAX_WIDTH`, `IMAGE_MAX_HEIGHT`, `IMAGE_QUALITY`: Sharp WebP optimization settings.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: push notification credentials.
- `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`: AI avatar generation.
- `JWT_SECRET`: required in production. Use a long random secret. Non-production falls back to the historical local development secret when omitted.
- `JWT_EXPIRES_IN`: token lifetime, default `7d`.
- `CRYPTO_VERSION`, `API_BASE_URL`: may be present locally; verify usage before relying on them.

Do not commit `.env`, `.env.local`, secrets, uploaded media, build output, or private upload directories.

## Commands

Install:

```bash
cd apps/web && npm install
cd apps/api && npm install
```

Run infrastructure:

```bash
docker compose up -d postgres
```

Run frontend:

```bash
cd apps/web
npm run dev
```

Run backend:

```bash
cd apps/api
npm run start:dev
```

Lint:

```bash
cd apps/web && npm run lint
cd apps/api && npm run lint
```

Typecheck:

```bash
cd apps/web && npx tsc --noEmit --pretty false
cd apps/api && npx tsc --noEmit --pretty false
```

Test:

```bash
cd apps/api && npm run test
cd apps/api && npm run test:e2e
```

The web app has no test script at the time this file was written.

Build:

```bash
cd apps/web && npm run build
cd apps/api && npm run build
```

Migrate/generate:

```bash
cd apps/api && npx prisma migrate dev --name <name>
cd apps/api && npx prisma migrate deploy
cd apps/api && npx prisma generate
```

## Coding Conventions

- Keep TypeScript strict-compatible.
- Use the existing quote style per app: frontend files mostly use double quotes; backend files mostly use single quotes and Prettier.
- Keep backend business rules in services and request validation in DTOs/controllers.
- Keep frontend API access centralized through `apiFetch`/`apiUrl`.
- Preserve app-specific storage keys and socket event names.
- Prefer small, focused changes over broad refactors.
- When adding new backend endpoints, add JWT guards and membership/ownership checks unless the endpoint is intentionally public.
- When changing settings, update both frontend option lists/types and backend DTO validation/schema defaults.
- When changing Prisma schema, add a migration and check impacted service include/select shapes.

## Things Codex Must Not Break

- Chat membership privacy checks for chats, messages, and private media.
- Auth token storage and bearer header behavior used by `apiFetch`.
- Socket event names and payload shapes used by both web and API.
- Message receipt/read/delivered behavior.
- Direct chat de-duplication in `ChatsService.create`.
- Story visibility rules: non-deleted, unexpired stories and owner/shared-chat access.
- Private upload paths and authenticated media streaming.
- Push subscription persistence and invalid-subscription cleanup.
- Call session lifecycle and pending-call sessionStorage handoff.
- Existing user settings enum values and defaults.
- Prisma migration history.

## Known Risky Areas

- JWT secret has a development fallback for local compatibility; production must set `JWT_SECRET`.
- Keep frontend `NEXT_PUBLIC_API_BASE_URL` aligned with backend public URL env vars (`PUBLIC_UPLOADS_BASE_URL`, `MEDIA_MESSAGE_BASE_URL`, `MEDIA_STORY_BASE_URL`) when not using the default `http://localhost:4000` local setup.
- Redis adapter setup uses `redis://${REDIS_HOST}:${REDIS_PORT}` even if env values are missing; it logs failures but leaves realtime local-only.
- Socket.IO authentication depends on frontend clients passing the current access token in the handshake; missing, invalid, or expired tokens should be rejected.
- `ChatConversationClient.tsx` is very large and owns messaging, media recording, realtime, and call behavior. Changes there need extra care.
- Call signaling is centralized in `MessagesGateway`; avoid reintroducing separate unauthenticated call gateways.
- Avatar uploads are public; keep them image-only and WebP-normalized before writing to `uploads`.
- Media upload validation depends on both MIME type and extension; encrypted `.babble` uploads are special-cased.
- User discovery/search endpoints are authenticated and intentionally return a limited DTO. Keep the public homepage off real user data, and confirm product/privacy requirements before expanding returned fields.
- Env files exist locally and are ignored; do not print or commit secret values.

## Recommended Future Workflow

1. Inspect the touched area first, especially the paired frontend/backend pieces for chats, messages, media, calls, stories, auth, or settings.
2. Check whether a change crosses a contract boundary: REST route, socket event, Prisma model, local/session storage key, service worker push payload, or media URL.
3. Make the smallest coherent code change and keep existing UI/API patterns.
4. For backend changes, run API typecheck and the relevant Jest tests. Add focused tests when changing service rules.
5. For frontend changes, run lint/typecheck/build where practical and manually test the changed route in the browser.
6. For schema changes, create a Prisma migration and verify `npx prisma generate`.
7. For realtime/call/media work, test with at least two users or two browser sessions when possible.
8. Never replace secured media fetching, membership checks, or socket payloads with simpler shortcuts unless the product requirement explicitly changes.
