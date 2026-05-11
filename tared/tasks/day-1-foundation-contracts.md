# Day 1 - Foundation and Contracts

## Goal

Lock the Tared Native Alpha foundation, contracts, ownership, scaffold plans, design direction, QA draft, and deployment plan before any app code is scaffolded.

## Exact Scope

- Source-of-truth planning and contract alignment only.
- Backend scaffold plan.
- iOS scaffold plan.
- Android scaffold plan.
- Docker Compose plan.
- Design system foundation.
- QA checklist draft.

## Assigned Agents

- Tared Master Architect Agent.
- Tared Backend Agent.
- Tared Database Agent.
- Tared iOS Agent.
- Tared Android Agent.
- Tared Realtime Agent.
- Tared Calls/WebRTC Agent.
- Tared Security/E2EE Agent.
- Tared UI/Design System Agent.
- Tared QA Agent.
- Tared DevOps/Release Agent.

## Expected Files/Modules

Planning/docs only:
- `tared/TARED_NATIVE_ALPHA_MASTER_PLAN.md`
- `tared/AGENTS.md`
- `tared/agents/`
- `tared/tasks/`
- `tared/docs/`

Future module plans:
- Backend modules: auth, users, devices, keys, conversations, messages, media, stories, profile, frames, calls, realtime, health.
- iOS modules: Auth, AppShell, ChatList, DirectChat, Composer, VoiceMessage, Reactions, Stories, ProfileSettings, Frames, Calls, Networking, Realtime, Media, DesignSystem.
- Android modules matching iOS.

## Acceptance Criteria

- All source-of-truth docs exist and agree on scope.
- Agent files exist for all 11 approved agents.
- Task files exist for all 4 days, bonus queue, and handoff template.
- Day-3 voice/emoji/GIF/stories scope is non-negotiable.
- Day-4 calls/WebRTC scope is non-negotiable.
- E2EE is documented as foundation-level only.
- Deferred scope is explicit.
- No Babble app code is modified.
- No app is scaffolded.
- First coding task is identified.

## Required Checks/Commands

- `git status`
- `rg -n "TODO|TBD|FIXME" tared` if `rg` is available.
- Review changed files to confirm all paths are under `tared/`.

## Manual QA

- Read each source-of-truth file for contradictions.
- Confirm agent boundaries do not overlap.
- Confirm tasks preserve the 4-day schedule.
- Confirm no public app store release is implied.

## Security Review Requirements

- Security/E2EE Agent reviews auth, device, key, media, realtime, call, privacy, and encryption language.
- Confirm docs do not claim full production E2EE.
- Confirm private media access remains required.

## What Not To Do

- Do not scaffold backend, iOS, or Android apps.
- Do not implement product features.
- Do not modify Babble v1 app code.
- Do not use network, package installation, deployment, or destructive commands.
- Do not change source-of-truth contracts without Master Architect approval.

## Early-Completion / Bonus-Task Rule

If Day-1 acceptance criteria pass, checks pass, QA review is complete, Security/E2EE review is complete, and changes are committed, agents may request Master Architect approval for the next task. Bonus work must follow `tared/tasks/bonus-task-queue.md`.

## Commit Policy

Commit only when assigned Day-1 work is complete, checks pass, `git status` has run, the diff is inside `tared/`, source-of-truth changes are approved, and the commit message is specific.

