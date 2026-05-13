# Tared Alpha Risks and Limitations

## Product Risks

- Four days is a very short timeline for native iOS, native Android, backend, media, realtime, and calls.
- The alpha must stay focused on direct messaging and 1:1 calls.
- Extra features can crowd out required voice/call reliability.

Mitigation:
- Follow the master plan acceptance criteria.
- Use the Bonus Task Queue policy.
- Defer nonessential features.

## E2EE Risks

- Full Signal-grade E2EE cannot be safely completed in four days.
- Alpha plaintext mode can be misunderstood if product language is sloppy.
- Future E2EE can be blocked by plaintext-dependent server features.

Mitigation:
- Keep E2EE foundation tables and envelope schema.
- Do not claim production E2EE.
- Do not build server features that require plaintext message inspection.

## WebRTC Risks

- Calls may fail on restrictive NAT/firewall networks without TURN.
- Native WebRTC setup can consume significant time on both platforms.
- Ringing while the app is killed/backgrounded may be limited without hardened push integration.
- Late ICE candidates can arrive after call end.
- Android native WebRTC has source/build verification, but real-device cross-platform QA is still required.
- iOS native WebRTC has source/static verification only until a Mac/Xcode build and real-device run are completed.

Mitigation:
- Include STUN config.
- Include TURN-ready config.
- Reject signaling for terminal or expired call IDs.
- Test iOS-to-Android calls early on Day 4.

## Media Risks

- Voice codec mismatch can break cross-platform playback.
- GIF validation can be bypassed if only MIME is checked.
- Public media URL shortcuts can break privacy expectations.
- Large uploads can harm alpha backend stability.
- `MEDIA_STORAGE_DRIVER=local` stores private media under the API `.tared-media` folder and is not durable across ephemeral or multi-instance deployments.
- `MEDIA_STORAGE_DRIVER=s3` uses S3-compatible private object storage, but the target bucket must be smoke-tested before tester links are sent.
- Public media URL shortcuts can break privacy expectations; alpha keeps media behind authenticated backend proxy endpoints.
- If S3 upload succeeds and the database completion update fails, an orphaned object can remain. This is accepted for alpha and needs cleanup/reconciliation before production claims.
- API request body limits and upload limits must be exercised during release smoke tests, especially because alpha media uploads use base64 JSON.

Mitigation:
- Use compatible audio formats.
- Validate GIF MIME, extension, and GIF87a/GIF89a header.
- Require authenticated media access.
- Enforce media size limits.
- Prefer S3/MinIO for tester deployment while keeping direct-to-S3 upload deferred.

## Realtime Risks

- Socket auth bugs can leak room access.
- Message ordering can differ between API fetch and realtime delivery.
- Reconnect behavior can duplicate events.

Mitigation:
- Server-side room authorization.
- Idempotent `clientMessageId`.
- Fetch-after-reconnect strategy.
- API remains source of truth.

## Delivery Risks

- iOS internal distribution setup can take calendar time.
- Android signing/internal distribution can slow tester onboarding.
- Backend deployment is blocked until Prisma migrations are created/reviewed and applied to the alpha database.
- Docker Compose includes Redis and MinIO. S3/MinIO private media storage is implemented, but the deployed bucket still needs target-environment smoke testing.
- VPS Docker Compose is a single-host internal alpha deployment path, not high availability.
- MinIO on the same VPS requires backups and disk monitoring before tester invites.
- Publicly exposing raw API, Postgres, Redis, or MinIO ports would create avoidable alpha security risk; Caddy HTTPS should be the public entrypoint.
- Caddy certificate issuance depends on correct DNS and public inbound ports `80` and `443`.
- TURN credentials can be configured, but TURN is not provisioned or validated until real-network call tests pass.
- Basic in-memory rate limiting is not a distributed rate-limit solution for multi-instance deployment.
- HTTP deployment smoke tests do not replace manual Socket.IO and real-device call verification.
- Parallel agents can conflict if ownership is not respected.
- Commands run from the wrong working directory can modify Babble code or unrelated local files.
- Automatic commits can accidentally include out-of-scope files if agents stage broadly.

Mitigation:
- DevOps/Release Agent owns distribution path.
- Master Architect enforces boundaries.
- Only one agent changes source-of-truth contracts at a time.
- Agents must run commands only inside the selected Codex workspace and assigned ownership boundary.
- Agents must run `git status` before any commit and stage assigned files only.
- Network, deployment, package installation, and destructive commands require explicit task permission or approval.
- Keep real VPS secrets in server-only files or a secret manager, never in the repository.

## Scale Limitations

Tared alpha is scale-ready by architecture, not scale-validated.

Do not claim:
- Million-user load validation.
- Multi-region active-active deployment.
- Database sharding completed.
- Global failover completed.
- Enterprise observability fully implemented.

Included:
- Stateless backend model.
- PostgreSQL indexes.
- Redis-ready config.
- S3-compatible media abstraction.
- Rate limiting.
- Health checks.
- Clean module boundaries.

Phase 1 hardening boundaries:
- Basic security headers, request IDs, CORS config, and request validation are alpha hardening, not a production security audit.
- Production wildcard CORS is blocked, but deployed origins still need to be reviewed before tester links are sent.
- The bounded JSON body parser is an alpha guardrail, not a replacement for streaming/direct-to-object-storage upload architecture.
- Redis remains config-ready unless the backend is wired to a Redis Socket.IO adapter or Redis-backed rate limiter.
- S3/MinIO private media service stores and streams through the backend adapter, but it is not production-validated until deployed storage smoke tests pass.
