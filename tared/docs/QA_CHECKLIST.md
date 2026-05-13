# Tared Native Alpha QA Checklist

## Scope Guard

- [ ] No Babble v1 app code modified.
- [ ] No app scaffolding occurs during planning-only tasks.
- [ ] All Tared work is under approved Tared paths.
- [ ] No public App Store or Play Store release language appears in alpha deliverables.

## Backend

- [ ] `GET /v2/health` returns ok.
- [ ] `GET /v2/health/ready` returns ready only when database access works.
- [ ] Startup logs include service/port context without secrets.
- [ ] Requests include `X-Request-Id`.
- [ ] JSON request body parsing rejects bodies above the alpha limit.
- [ ] Signup creates user, session, and device.
- [ ] Login creates/updates session and device.
- [ ] Logout revokes session.
- [ ] Authenticated endpoints reject missing/invalid token.
- [ ] Rate limiting applies to auth endpoints.
- [ ] Basic alpha rate limiting applies to message/media/call signaling paths.
- [ ] CORS and security headers are configured.
- [ ] Production CORS rejects wildcard origins.
- [ ] `DATABASE_URL`, `SESSION_SECRET`, `PORT`, and `NODE_ENV` are required in deployed runtime.
- [ ] Prisma migrations exist, are reviewed, and deploy cleanly against alpha PostgreSQL.
- [ ] Direct conversation creation prevents duplicates.
- [ ] Non-participant cannot read conversation.
- [ ] Message send persists envelope.
- [ ] Message list paginates by conversation and time.
- [ ] Socket auth rejects invalid token.
- [ ] Socket room join rejects non-participant.
- [ ] Realtime text delivery works.
- [ ] Reaction add/remove persists and broadcasts.
- [ ] GIF upload validates MIME, extension, and GIF87a/GIF89a header.
- [ ] Private media endpoint rejects unauthorized user.
- [ ] `MEDIA_STORAGE_DRIVER=s3` is configured for tester deployment, or `local` is explicitly accepted as a single-instance alpha fallback.
- [ ] S3/MinIO private media upload and authenticated download pass the backend smoke test.
- [ ] Direct S3 object URLs are not returned to clients.
- [ ] Voice media stores duration and plays through authenticated access.
- [ ] Story feed excludes expired stories.
- [ ] Story delete requires owner.
- [ ] Call create requires direct conversation participant.
- [ ] Call accept requires callee.
- [ ] Call reject requires callee.
- [ ] Call end requires participant.
- [ ] Expired/ended/rejected calls reject signaling.
- [ ] Critical API tests pass for auth/chat/message/call paths.
- [ ] `npm.cmd run smoke:alpha` passes against the deployed internal alpha backend URL.
- [ ] Manual Socket.IO smoke verifies `server:ready`, conversation join, realtime message delivery, and accepted-call signaling events.

## iOS

- [ ] Signup/login works.
- [ ] Session persists securely.
- [ ] Protected shell blocks unauthenticated access.
- [ ] Chat list loads.
- [ ] Direct chat opens.
- [ ] Text composer sends messages.
- [ ] Realtime text receive works.
- [ ] Voice recording works.
- [ ] Voice upload works.
- [ ] Voice playback works.
- [ ] Voice bubble shows duration/progress.
- [ ] Emoji reaction picker works.
- [ ] Reactions render on text and voice.
- [ ] GIF send/view works where feasible.
- [ ] Stories strip/viewer works.
- [ ] Profile/settings update works.
- [ ] Frame selector updates UI.
- [ ] Ringing call UI appears.
- [ ] Accept/reject/end works.
- [ ] Audio call works.
- [ ] Video call works.
- [ ] Mute/camera controls work.
- [ ] Local/remote media views render.

## Android

- [ ] Signup/login works.
- [ ] Session persists securely.
- [ ] Protected shell blocks unauthenticated access.
- [ ] Chat list loads.
- [ ] Direct chat opens.
- [ ] Text composer sends messages.
- [ ] Realtime text receive works.
- [ ] Voice recording works.
- [ ] Voice upload works.
- [ ] Voice playback works.
- [ ] Voice bubble shows duration/progress.
- [ ] Emoji reaction picker works.
- [ ] Reactions render on text and voice.
- [ ] GIF send/view works where feasible.
- [ ] Stories strip/viewer works.
- [ ] Profile/settings update works.
- [ ] Frame selector updates UI.
- [ ] Ringing call UI appears.
- [ ] Accept/reject/end works.
- [ ] Audio call works.
- [ ] Video call works.
- [ ] Mute/camera controls work.
- [ ] Local/remote media views render.

## Cross-Platform Required Paths

- [ ] iOS sends text to Android.
- [ ] Android sends text to iOS.
- [ ] iOS sends voice message to Android and Android plays it.
- [ ] Android sends voice message to iOS and iOS plays it.
- [ ] iOS reacts to Android text message.
- [ ] Android reacts to iOS voice message.
- [ ] GIF sent from iOS displays on Android.
- [ ] GIF sent from Android displays on iOS.
- [ ] iOS starts audio call with Android.
- [ ] Android starts audio call with iOS.
- [ ] iOS starts video call with Android.
- [ ] Android starts video call with iOS.
- [ ] Rejected call ends cleanly on both clients.
- [ ] Ended call cannot receive late ICE/offer/answer events.

## Security/E2EE Foundation Review

- [ ] Device model exists.
- [ ] Identity key table exists.
- [ ] Signed prekey table exists.
- [ ] One-time prekey table exists.
- [ ] Message schema supports ciphertext path.
- [ ] Attachment schema supports encryption metadata.
- [ ] Docs do not claim full production E2EE.
- [ ] Private media access is enforced.
- [ ] No permanent public media URLs are required.

## Release Readiness

- [ ] Backend deployed and health checked.
- [ ] VPS firewall exposes only SSH/HTTP/HTTPS publicly.
- [ ] Caddy HTTPS reverse proxy serves `https://<alpha-domain>/v2/health`.
- [ ] API, Postgres, Redis, and MinIO ports are private or firewall-blocked from the public internet.
- [ ] Server-only env/override files contain real secrets and are not committed.
- [ ] Backend HTTP smoke test passed against deployed URL with synthetic users.
- [ ] Environment variables documented.
- [ ] Redis usage is either verified or documented as optional/config-ready for single-instance alpha.
- [ ] S3/MinIO private media storage is verified against the alpha bucket, or local storage is documented as a single-instance fallback.
- [ ] TURN is provisioned and verified on at least one restrictive network.
- [ ] Android native WebRTC build verification remains passing.
- [ ] iOS native WebRTC is verified on Mac/Xcode.
- [ ] iOS internal tester link ready.
- [ ] Android internal tester link/APK ready.
- [ ] Tester instructions sent.
- [ ] Known limitations sent.
- [ ] 20 tester roster prepared.
