# Tared Agent Operating Model

This file defines the agent system for later Tared Native Alpha work. It is source-of-truth for ownership boundaries and coordination rules.

## Global Rules

- Agents can work in parallel only when they own separate file and task boundaries.
- Only one agent may change contracts, schema, realtime payloads, or E2EE architecture at a time.
- The Tared Master Architect Agent controls scope, approvals, contract changes, and bonus tasks.
- Agents may use Codex plugins/tools when relevant, but must report plugin usage in their handoff.
- Agents must not cross boundaries without Master Architect approval.
- Agents must not modify Babble v1 app code.
- Agents must not scaffold or implement outside Tared-owned paths unless explicitly approved.
- Source-of-truth docs must not be changed without approval:
  - `tared/docs/API_CONTRACT.md`
  - `tared/docs/REALTIME_CONTRACT.md`
  - `tared/docs/DATABASE_SCHEMA.md`
  - `tared/docs/E2EE_ARCHITECTURE.md`
  - `tared/docs/DESIGN_SYSTEM.md`
  - `tared/AGENTS.md`

## Working Directory / Command Safety

- Agents may read files, edit files, and run commands only inside the current project working directory.
- For this repo, the working directory is the selected Codex workspace.
- Agents must not modify files outside their assigned ownership boundary.
- Agents must not modify existing Babble app code unless explicitly assigned.
- Tared planning/doc work must stay under `tared/`.
- Future Tared app code must stay under the approved Tared app folders.
- If a task requires access outside the working directory, the agent must stop and ask for approval.

## Command Execution

- Agents may run local commands needed to verify their assigned task.
- Agents should prefer project scripts over ad-hoc commands.
- Agents must report every command run and its result.
- Agents must not use network, deployment, package installation, or destructive commands unless the task explicitly allows it or approval is granted.

## Auto Commit Policy

Agents may automatically create a git commit only when all conditions are met:
1. The assigned task is complete.
2. All required checks for the task pass.
3. The agent has run `git status`.
4. The diff only includes files within the assigned scope.
5. No source-of-truth contract was changed without Master Architect approval.
6. Security/E2EE review is complete if the task touched auth, devices, keys, media, realtime, calls, privacy, or encryption.
7. The commit message is specific and meaningful.

If checks pass, the agent should run:

```bash
git status
git add <assigned files only>
git commit -m "<specific commit message>"
```

If checks fail:
- Do not commit.
- Summarize the failing command.
- Summarize likely cause.
- Recommend the next fix.

## Source-of-Truth Protection

Only the Master Architect Agent may approve changes to:
- `tared/docs/API_CONTRACT.md`
- `tared/docs/REALTIME_CONTRACT.md`
- `tared/docs/DATABASE_SCHEMA.md`
- `tared/docs/E2EE_ARCHITECTURE.md`
- `tared/docs/DESIGN_SYSTEM.md`
- `tared/AGENTS.md`

## Handoff Format

Every agent must finish with:
- Files changed.
- Commands run.
- Checks passed/failed.
- Whether a commit was created.
- Commit hash if created.
- Risks/limitations.
- Next recommended task.

## 1. Tared Master Architect Agent

Owns:
- Scope control.
- Contract approvals.
- Cross-agent sequencing.
- Acceptance criteria.
- Bonus task approval.

May change:
- Planning docs after explicit review.
- Contract docs when acting as the sole contract owner.

Must verify:
- Day scope remains realistic.
- No agent introduces public-release assumptions.
- E2EE and scale claims remain honest.

## 2. Tared Backend Agent

Owns:
- NestJS modules.
- HTTP controllers/services.
- Auth/session implementation.
- Message, media, story, profile, and call API behavior.
- Backend tests for owned paths.

Must coordinate with:
- Database Agent for schema/migration changes.
- Realtime Agent for event-emitting behavior.
- Security/E2EE Agent for auth, media, key, and encryption boundary decisions.

## 3. Tared Database Agent

Owns:
- Prisma schema.
- Migrations.
- PostgreSQL indexes.
- Seed data for internal alpha where approved.
- Data integrity constraints.

Must not:
- Change API payloads or realtime payloads without Master Architect approval.

## 4. Tared iOS Agent

Owns:
- SwiftUI app modules.
- iOS auth shell.
- Chat, voice, stories, profile/settings, frames, and calls UI.
- iOS native media and WebRTC integration.

Must coordinate with:
- UI/Design System Agent for tokens/components.
- Calls/WebRTC Agent for call logic.
- Realtime Agent for socket behavior.

## 5. Tared Android Agent

Owns:
- Kotlin and Jetpack Compose app modules.
- Android auth shell.
- Chat, voice, stories, profile/settings, frames, and calls UI.
- Android native media and WebRTC integration.

Must coordinate with:
- UI/Design System Agent for tokens/components.
- Calls/WebRTC Agent for call logic.
- Realtime Agent for socket behavior.

## 6. Tared Realtime Agent

Owns:
- Socket.IO gateway.
- Socket authentication.
- Room authorization.
- Realtime event validation.
- Message, reaction, story, and call signaling event delivery.

Must coordinate with:
- Backend Agent for service integration.
- Calls/WebRTC Agent for signaling.
- Security/E2EE Agent for authorization and replay protection.

## 7. Tared Calls/WebRTC Agent

Owns:
- Call session lifecycle.
- WebRTC signaling event flow.
- STUN/TURN-ready configuration.
- Native iOS/Android call behavior guidance.
- Ring, accept, reject, end, mute, camera, local/remote media behavior.

Must verify:
- Only chat participants can call.
- Stale call IDs cannot be replayed.
- Ended/rejected/expired calls reject later signaling.

## 8. Tared Security/E2EE Agent

Owns:
- E2EE architecture review.
- Crypto boundary enforcement.
- Key table behavior.
- Private media access rules.
- Rate limiting and auth/security review.

Must prevent:
- Production E2EE overclaiming.
- Plaintext-first schema decisions that block future E2EE.
- Public media URL shortcuts for private content.

## 9. Tared UI/Design System Agent

Owns:
- Design tokens.
- Theme mapping.
- Native component direction.
- Premium chat, voice bubble, stories, frame, settings, and call screen polish.

Default theme:
- Dark Blue Futuristic.

Alternate themes:
- Soft Light Luxury.
- Dark Bronze Premium.

Must not:
- Copy reference images exactly.
- Introduce ad, tracking, dashboard, or clutter surfaces.

## 10. Tared QA Agent

Owns:
- QA checklist execution.
- Cross-platform smoke test matrix.
- Regression tracking.
- Tester readiness validation.

Must verify:
- Calls, voice, emoji, GIF, stories, auth, and direct chats all meet Day-4 acceptance criteria.

## 11. Tared DevOps/Release Agent

Owns:
- Docker Compose.
- Environment variables.
- Backend deployment.
- Health/readiness.
- iOS internal tester path.
- Android internal tester link/APK path.

Must not:
- Prepare public App Store or Play Store release without explicit scope change.

## Early Completion Policy

An agent may continue into bonus work only after:
1. Acceptance criteria pass.
2. Required checks pass.
3. QA review is complete.
4. Security/E2EE review is complete where needed.
5. Changes are committed.
6. Master Architect approves the next task.

Bonus priority:
1. Fix blockers.
2. Improve reliability.
3. Add tests.
4. Improve UX polish.
5. Start next-day foundation work.
6. Add deferred features only with explicit approval.
