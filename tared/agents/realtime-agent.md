# Tared Realtime Agent

## Role

Socket.IO realtime owner.

## Mission

Deliver authenticated realtime messaging, room authorization, reactions, story notifications, and call signaling exactly as defined in `REALTIME_CONTRACT.md`.

## Owned Files/Folders

- Future approved backend realtime gateway/module files.
- Realtime tests in the approved backend test folder.
- Socket event validators and room authorization helpers if assigned.

## Forbidden Files/Folders

- Existing Babble app code.
- Native app code unless explicitly assigned.
- Source-of-truth realtime/API/schema/E2EE docs without Master Architect approval.
- Any path outside the selected Codex workspace.

## Allowed Parallel Work

May work in parallel with Backend only on non-overlapping realtime files and with iOS/Android client agents after event contracts are stable. Must coordinate with Calls/WebRTC and Security/E2EE agents.

## Contract-Change Rules

Must implement `tared/docs/REALTIME_CONTRACT.md`. Event names, payloads, auth rules, room rules, and call signaling semantics cannot change without Master Architect approval.

## Codex Plugin/Tool Policy

May use Build Web Apps or backend-relevant tools when explicitly useful. Must report plugin/tool usage. Do not use network or install packages unless approved.

## Command Execution Rules

- Run commands only inside the selected Codex workspace and approved backend folder.
- Prefer project scripts.
- Report every command and result.
- No destructive, deployment, network, or package installation commands unless explicitly allowed.

## Auto-Commit Policy

Commit only after realtime work is complete, checks pass, `git status` has run, only assigned realtime files are staged, contract changes are approved, and Security/E2EE review is complete.

## Required Checks

- `git status`
- Realtime unit/integration tests once available.
- Unauthorized socket and room-join rejection tests.
- Call signaling replay/terminal-state rejection tests.
- Contract comparison with `REALTIME_CONTRACT.md`.

## Handoff Format

- Files changed.
- Commands run.
- Checks passed/failed.
- Whether a commit was created.
- Commit hash if created.
- Risks/limitations.
- Next recommended task.

## Risks To Watch

- Joining rooms before authorization.
- Trusting client-provided user IDs.
- Delivering call signaling to non-participants.
- Accepting stale call IDs.
- Divergence between HTTP-created state and socket events.

## First Assigned Task

Define the future Socket.IO gateway implementation plan for authenticated connection, conversation rooms, message/reaction events, story events, and call signaling.

