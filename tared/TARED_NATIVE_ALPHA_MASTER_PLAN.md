# Tared Native Alpha Master Plan

> Source of truth for the 4-day Tared Native Alpha. Later agents must treat this document and the files in `tared/docs/` as contract authority unless the Tared Master Architect Agent explicitly approves a change.

## 1. Product Vision

Tared is a native iOS and Android messaging app for pure conversation without the weight of tracking, crappy ads, or bloat. The Day-4 alpha exists to prove that 20 real testers can sign up, chat, send voice messages, react with emoji, share safe GIFs, post stories, and complete real 1:1 audio/video calls from a clean native foundation.

Tared is not Babble v1 with a new coat of paint. Babble is reference material for product lessons, user experience ideas, custom SVG/icon direction, voice message style, frames, stories, realtime calls, and known security/performance pitfalls.

## 2. Tared Brand Meaning and Promise

Name: Tared

Tagline: Unladen Communication

Product promise: Pure conversation without the weight of tracking, crappy ads, or bloat.

Brand meaning:
- Tared means stripped down to what matters.
- The product should feel light, private, direct, and premium.
- The app earns trust by removing surveillance-like surfaces, clutter, and dark-pattern monetization.
- Visual personality comes from bubbles, voice UI, frames, icons, stories, calls, and theme craft, not from ads or engagement traps.

## 3. What Is Reused From Babble v1

Babble may be used as reference for:
- Direct chat product flow.
- Chat list, direct chat screen, composer, and message bubble behaviors.
- Babble-style voice messages: custom bubble, playback affordance, sender/receiver styling, and premium play icon direction.
- Curated emoji reaction behavior and receiver bubble reaction positioning.
- Safe GIF send/view goals, without external search in alpha.
- Stories strip, viewer, upload, delete, and 24h expiry behavior.
- Profile/settings and frame option ideas.
- Realtime call feature expectations.
- Custom SVG icon style direction.
- Security and privacy lessons.
- Performance lessons and bugs already discovered.

## 4. What Must Not Be Copied From Babble v1

Tared must not copy:
- Fragile architecture or tightly coupled frontend/backend assumptions.
- Plaintext-first message models that block E2EE later.
- Media access patterns that rely on public URLs for private chat content.
- Realtime event payloads without explicit authorization rules.
- Client state designs that make message, call, or media race conditions likely.
- Unbounded uploads, unsafe GIF handling, or MIME-only validation.
- Tracking, ad, analytics, or engagement-maximization surfaces.
- Any code or asset unless later explicitly approved; this planning task creates docs only.

## 5. Final 4-Day Alpha Scope

Backend:
- NestJS v2 API with TypeScript.
- PostgreSQL and Prisma.
- Redis-ready configuration.
- S3-compatible storage-ready abstraction.
- Auth/session, users, devices, E2EE-ready key tables.
- Conversations, direct chats, message envelope schema, text messages.
- Socket.IO auth, room authorization, and realtime events.
- Private media upload/playback for voice, GIF, and story images.
- Babble/Tared-style voice message support.
- Emoji reactions on text and voice messages.
- Safe GIF upload/send/view.
- Image stories upload/view/delete with 24h expiry filtering.
- Basic profile/settings and frame options.
- Real 1:1 audio/video call sessions and signaling.
- Rate limiting, CORS/security headers, health endpoint.
- Docker Compose.
- API tests for critical auth/chat/message/call paths.

iOS:
- Native SwiftUI app.
- Login/signup and protected app shell.
- Chat list, direct chat screen, realtime text, composer.
- Voice record/play and premium Tared voice bubble.
- Emoji reactions, safe GIF display/send where feasible.
- Stories strip/viewer.
- Profile/settings and frame options.
- Real 1:1 audio/video call UI with ring, accept, reject, end, mute, camera controls, and local/remote media views.

Android:
- Native Kotlin and Jetpack Compose app.
- Same Day-4 feature target as iOS, using native Android media, WebRTC, and Compose UI.

## 6. Explicit Deferred Scope

Deferred until after alpha:
- Full Signal-grade E2EE implementation.
- Safety number UX.
- Group sender keys.
- Multi-device key verification UX.
- Production crypto audit.
- Historical message migration.
- External GIF search integration.
- Group chats.
- Push notification hardening beyond internal tester needs.
- Public App Store or Play Store release.
- Million-user load validation.
- Multi-region active-active deployment.
- Database sharding.
- Global failover.
- Enterprise observability.
- Full moderation/admin console.

## 7. Backend Architecture

Backend architecture is modular NestJS with clean boundaries:
- `auth`: signup, login, session issuance, session revocation.
- `users`: profile, settings, device registration.
- `keys`: E2EE-ready identity keys, signed prekeys, one-time prekeys.
- `conversations`: direct chat creation and participant authorization.
- `messages`: encrypted-message-ready envelopes, text payloads, attachment metadata, reactions.
- `media`: S3-compatible private object abstraction, upload validation, signed/authenticated download.
- `stories`: story upload, viewer feed, delete, expiry filtering.
- `calls`: call session state, participant authorization, replay protection, timeout cleanup.
- `realtime`: Socket.IO gateway, socket auth, room membership, event validation.
- `health`: liveness/readiness.

The backend must remain stateless except for PostgreSQL, future Redis, and S3-compatible object storage.

## 8. iOS Architecture

iOS uses native SwiftUI with:
- MVVM-style feature modules.
- URLSession or generated OpenAPI client for HTTP.
- Socket.IO native client for realtime.
- Keychain for auth/session tokens.
- AVAudioRecorder/AVAudioPlayer or AVFoundation equivalent for voice.
- WebRTC iOS framework for audio/video calls.
- Local state stores that mirror server contracts instead of inventing parallel models.
- Theme tokens mapped from `docs/DESIGN_SYSTEM.md`.

Suggested modules:
- Auth
- AppShell
- ChatList
- DirectChat
- Composer
- VoiceMessage
- Reactions
- Stories
- ProfileSettings
- Frames
- Calls
- Networking
- Realtime
- Media
- DesignSystem

## 9. Android Architecture

Android uses native Kotlin and Jetpack Compose with:
- MVVM and unidirectional state flow.
- Retrofit/OkHttp or generated OpenAPI client for HTTP.
- Socket.IO Android client for realtime.
- EncryptedSharedPreferences or Android Keystore-backed storage for tokens.
- MediaRecorder/ExoPlayer or platform equivalents for voice.
- WebRTC Android SDK for calls.
- Compose design tokens mapped from `docs/DESIGN_SYSTEM.md`.

Suggested modules match iOS to preserve cross-platform parity.

## 10. Database Schema Direction

The schema must support:
- Users and sessions.
- Devices per user.
- E2EE identity keys, signed prekeys, and one-time prekeys.
- Direct conversations and participants.
- Message envelopes that can hold plaintext alpha text while remaining encrypted-message-ready.
- Attachments that can become encrypted attachments later.
- Reactions on text and voice messages.
- Stories with 24h expiry.
- Frame options and profile settings.
- Call sessions with replay protection and lifecycle state.

The source-of-truth database direction is `tared/docs/DATABASE_SCHEMA.md`.

## 11. E2EE-Ready Architecture

Day 4 must not claim full production E2EE. It must create the foundation:
- Device model.
- Identity key tables.
- Signed prekey tables.
- One-time prekey tables.
- Message envelope schema.
- Attachment envelope schema.
- Explicit crypto boundaries.
- No server-side design that requires long-term plaintext assumptions.

The source-of-truth E2EE design is `tared/docs/E2EE_ARCHITECTURE.md`.

## 12. Realtime Architecture

Realtime uses Socket.IO with authenticated sockets:
- Client connects with session token.
- Server validates token and binds socket to user/device.
- Server only joins conversation rooms after participant authorization.
- Realtime payloads mirror API schema names.
- Call signaling uses dedicated call room plus participant checks.
- Old or ended call IDs are rejected.

The source-of-truth event map is `tared/docs/REALTIME_CONTRACT.md`.

## 13. Calls/WebRTC Architecture

Calls are non-negotiable for Day 4.

Required alpha call capability:
- 1:1 audio call.
- 1:1 video call.
- Ring, accept, reject, end.
- Mute/unmute.
- Camera on/off.
- Local and remote media views.
- Authenticated signaling.
- Only chat participants can call.
- Old call IDs cannot be replayed.

Architecture:
- Native WebRTC peer connection on iOS and Android.
- Socket.IO signaling for offer, answer, ICE candidates, and call state.
- PostgreSQL `CallSession` record for call authorization, state, timeout, and replay checks.
- STUN configured for alpha.
- TURN-ready config present, even if TURN service is not required for all internal tests.
- Server does not terminate or inspect media.

Alpha limitations:
- 1:1 only.
- No group calls.
- No call recording.
- Network traversal may fail without configured TURN in restrictive networks.
- Push-based ringing may be limited in internal alpha if app is killed.

## 14. Voice Message Architecture

Voice messages are non-negotiable for Day 4.

Required alpha voice capability:
- iOS user can send voice message to Android user.
- Android user can send voice message to iOS user.
- Voice uploads privately.
- Voice plays back in chat.
- Voice bubble matches Tared/Babble premium style.
- Emoji reactions work on voice messages.

Architecture:
- Native recording on each platform.
- Server-side upload endpoint creates private media object.
- Message envelope references attachment metadata.
- Authenticated playback endpoint authorizes conversation participant before streaming or returning a short-lived signed URL.
- UI shows duration, play/pause, progress, sender/receiver bubble styling, and custom voice/play icon direction.

## 15. Emoji/GIF Architecture

Emoji:
- Curated reaction picker only.
- Reactions allowed on text and voice messages.
- Sender and receiver can react.
- Receiver bubble emoji icon is positioned bottom-left.
- Reactions are persisted and broadcast over realtime.

GIF:
- Safe upload/send/view only.
- Validate MIME, extension, and GIF87a/GIF89a header.
- Store as private media.
- Serve only through authenticated media access.
- External GIF search is deferred/post-alpha.

## 16. Stories Architecture

Stories:
- Image stories only in Day 4.
- Upload, view, and delete.
- Feed filters out stories older than 24 hours.
- Private authenticated media access.
- Realtime notification may announce story created/deleted, but feed API remains source of truth.

## 17. Profile/Settings/Frame Architecture

Profile/settings:
- Display name, avatar reference, theme preference, frame preference, basic privacy settings.
- No tracking settings because there is no tracking.

Frames:
- A controlled set of alpha frame options.
- Frame choice saved per user profile.
- Native clients render frame around avatar/profile surfaces and optionally chat identity surfaces.

## 18. Media Storage Architecture

Media uses an S3-compatible abstraction from day one:
- Local dev may use MinIO.
- Production alpha may use any S3-compatible provider.
- Server validates uploads before persistence.
- Object keys are opaque and scoped by media type.
- Media records store owner, conversation/story scope, MIME, byte size, duration, width/height when relevant, and encryption metadata placeholders.
- Clients never rely on permanently public media URLs.

## 19. API Endpoint Map

The API source of truth is `tared/docs/API_CONTRACT.md`. Core groups:
- `/health`
- `/auth/*`
- `/me`
- `/users/*`
- `/devices/*`
- `/keys/*`
- `/conversations/*`
- `/messages/*`
- `/media/*`
- `/stories/*`
- `/profile/*`
- `/frames/*`
- `/calls/*`

## 20. Realtime Event Map

The realtime source of truth is `tared/docs/REALTIME_CONTRACT.md`. Core groups:
- Connection/auth events.
- Conversation room events.
- Message created/read/reaction events.
- Voice/GIF attachment message events.
- Story created/deleted events.
- Call lifecycle and WebRTC signaling events.

## 21. Security Model

Security requirements:
- Password hashing with a modern algorithm such as Argon2id or bcrypt with strong cost.
- Session tokens stored securely on native clients.
- Rate limiting for auth, media, messages, and signaling.
- CORS restricted to known alpha clients/admin tooling.
- Helmet/security headers for HTTP.
- Conversation participant authorization for messages, media, stories where relevant, and calls.
- Upload validation by MIME, extension, magic bytes/header, size, and media type policy.
- Private media access.
- No behavioral tracking.
- No ads.
- Audit-friendly module boundaries.

## 22. Scale-Ready Architecture Model

Scale-ready means the alpha architecture avoids known dead ends:
- Stateless NestJS app servers.
- PostgreSQL indexes on auth, conversations, messages, call sessions, stories, and media ownership.
- Redis-ready config for Socket.IO adapter, rate limiting, and ephemeral call state.
- S3-compatible media storage.
- Docker Compose for local/dev parity.
- Health checks.
- Clean module boundaries.
- OpenAPI-ready contract.

The alpha does not claim load validation, global failover, sharding, or enterprise observability.

## 23. UI/UX Design Direction From Reference Images

Use the provided reference images as inspiration, not as templates to copy.

Default alpha theme: Dark Blue Futuristic.

Alternate themes:
- Soft Light Luxury.
- Dark Bronze Premium.

Extract direction for:
- Color tokens.
- Surfaces and glassmorphic cards.
- Chat bubbles.
- Avatars and frames.
- Voice bubbles.
- Stories strip.
- Profile/settings layout.
- Bottom navigation.
- Loading/error/empty states.
- Call screen style.
- Emoji reaction placement.
- GIF preview styling.

Design principles:
- Premium, not cluttered.
- Fast, not heavy.
- Native, not web-feeling.
- Conversation-first.
- No ads, tracking surfaces, or unnecessary dashboards.

## 24. 4-Day Execution Plan

Day 1 - Foundation and contracts:
- Finalize these source-of-truth docs.
- Prepare backend scaffold plan.
- Prepare iOS scaffold plan.
- Prepare Android scaffold plan.
- Define Docker Compose plan.
- Define design tokens and UI component direction.
- Draft QA checklist.

Day 2 - Auth, users, direct chat, realtime text:
- Auth/session.
- Users/devices.
- Direct chat creation.
- Chat list and direct chat screens.
- Text composer.
- Message send/list.
- Socket auth and room authorization.
- Basic profile.

Day 3 - Voice, emojis, GIFs, stories, settings, frames:
- Voice record/upload/play.
- Tared-style voice bubble.
- Emoji reactions.
- Safe GIF upload/send/view.
- Image stories upload/view/delete.
- 24h story expiry filtering.
- Profile/settings.
- Frame options.
- Private media access.

Day 4 - Calls, deployment, QA, tester links:
- WebRTC 1:1 audio/video.
- Call session state and signaling.
- Ring/accept/reject/end.
- Mute/camera controls.
- STUN config and TURN-ready config.
- Backend deployment.
- iOS internal tester distribution.
- Android internal tester distribution.
- Tester instructions.
- Known limitations.
- Final QA.

## 25. Hour-by-Hour / Day-by-Day Milestone Schedule

Day 1:
- Hours 1-2: Lock product scope, source-of-truth docs, and agent ownership.
- Hours 3-4: Lock API, realtime, database, E2EE, and media contracts.
- Hours 5-6: Lock iOS/Android architecture and design tokens.
- Hours 7-8: Lock QA, deployment, tester instructions, and first coding task.

Day 2:
- Hours 1-2: Backend auth/session, users, devices.
- Hours 3-4: Backend conversations/messages and API tests.
- Hours 5-6: Socket auth, room authorization, realtime text.
- Hours 7-8: iOS/Android auth shell, chat list, direct chat text path.

Day 3:
- Hours 1-2: Media abstraction and private access.
- Hours 3-4: Voice recording/upload/playback cross-platform.
- Hours 5-6: Reactions, GIF validation/send/view.
- Hours 7-8: Stories, settings, frames, UI polish pass.

Day 4:
- Hours 1-2: Call database/session lifecycle and signaling.
- Hours 3-4: Native WebRTC iOS/Android call path.
- Hours 5-6: Deployment, internal builds, tester links/APK.
- Hours 7-8: Final QA, risk notes, known limitations, handoff.

## 26. Acceptance Criteria for Each Day

Day 1 acceptance:
- All files listed in this planning task exist under `tared/`.
- Contracts are internally consistent.
- Deferred scope is explicit.
- First coding task is identified.

Day 2 acceptance:
- A tester can sign up/login.
- A tester can create/open a direct chat.
- Text messages persist and appear in realtime.
- Unauthorized room access is rejected.
- Critical API tests pass.

Day 3 acceptance:
- iOS and Android can exchange playable private voice messages.
- Text and voice messages support emoji reactions.
- GIF upload validates MIME, extension, and header.
- Stories upload/view/delete and 24h expiry work.
- Profile/settings/frame changes persist.

Day 4 acceptance:
- iOS and Android can complete a real 1:1 audio call.
- iOS and Android can complete a real 1:1 video call.
- Ring/accept/reject/end/mute/camera flows work.
- Only chat participants can call.
- Old call IDs are rejected.
- Internal tester distribution assets are ready.
- Known limitations are documented.

## 27. Internal Tester Distribution Plan

iOS:
- Internal tester link only.
- Use TestFlight internal testing or another approved internal distribution path.
- No public App Store listing.

Android:
- Internal tester link/APK only.
- Use internal testing track or direct APK distribution to named testers.
- No public Play Store listing.

Tester cohort:
- 20 real testers.
- Pair testers across iOS/Android for cross-platform voice and call checks.
- Provide tester instructions from `tared/docs/TESTER_INSTRUCTIONS.md`.

## 28. QA Strategy

QA combines:
- Contract review.
- API tests for auth/chat/message/call paths.
- Manual iOS/Android smoke tests.
- Cross-platform media tests.
- WebRTC call matrix.
- Security/E2EE foundation review.
- Regression checklist before tester links.

The source-of-truth checklist is `tared/docs/QA_CHECKLIST.md`.

## 29. Deployment Strategy

Deployment target:
- Internal alpha backend only.
- PostgreSQL provisioned.
- Redis config present and ready.
- S3-compatible storage configured.
- Environment variables documented.
- Docker Compose available for local dev.
- Health endpoint used for readiness checks.

The source-of-truth deployment guide is `tared/docs/DEPLOYMENT.md`.

## 30. Known Risks

Known risks:
- WebRTC can be unstable without TURN on restrictive networks.
- Four days is too short for production-grade E2EE.
- Native iOS and Android parallel delivery is schedule-sensitive.
- Voice recording/playback codec compatibility must be tested early.
- Media privacy can regress if public URLs are introduced.
- Socket authorization and stale call replay protection are critical.
- Internal distribution setup may consume calendar time.

Detailed risks are in `tared/docs/RISKS_AND_LIMITATIONS.md`.

## 31. First Coding Task After Planning

First next Codex task:

Create the Tared backend scaffold under a new Tared-owned app directory, using NestJS, Prisma, PostgreSQL, Docker Compose, health endpoint, configuration validation, and empty modules for auth, users, devices, keys, conversations, messages, media, stories, calls, and realtime. Do not implement product features until scaffold, tests, lint, and contract alignment are complete.

## Agent System

Agents to create later:
1. Tared Master Architect Agent.
2. Tared Backend Agent.
3. Tared Database Agent.
4. Tared iOS Agent.
5. Tared Android Agent.
6. Tared Realtime Agent.
7. Tared Calls/WebRTC Agent.
8. Tared Security/E2EE Agent.
9. Tared UI/Design System Agent.
10. Tared QA Agent.
11. Tared DevOps/Release Agent.

Rules:
- Agents may work in parallel only when they own separate file/task boundaries.
- Only one agent may change contracts, schema, realtime payloads, or E2EE architecture at a time.
- The Master Architect controls scope, approvals, contract changes, and bonus tasks.
- Agents may use Codex plugins/tools when relevant, but must report plugin usage.
- Agents must not cross boundaries without approval.
- Later agents must not change `API_CONTRACT.md`, `REALTIME_CONTRACT.md`, `DATABASE_SCHEMA.md`, `E2EE_ARCHITECTURE.md`, or `DESIGN_SYSTEM.md` unless the Master Architect explicitly approves the change.

## Early Completion and Bonus Task Queue Policy

Agents that finish early may continue only after:
1. Acceptance criteria pass.
2. Required checks pass.
3. QA review is complete.
4. Security/E2EE review is complete where needed.
5. Changes are committed.
6. Master Architect approves the next task.

Bonus task priority:
1. Fix blockers.
2. Improve reliability.
3. Add tests.
4. Improve UX polish.
5. Start next-day foundation work.
6. Add deferred features only with explicit approval.

