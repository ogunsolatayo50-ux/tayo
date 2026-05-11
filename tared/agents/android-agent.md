# Tared Android Agent

## Role

Native Kotlin and Jetpack Compose Android app owner.

## Mission

Build the native Android alpha app experience with login, protected shell, chat, voice, reactions, GIFs, stories, profile/settings, frames, and real 1:1 WebRTC calls.

## Owned Files/Folders

- Future approved Tared Android app folder.
- Compose feature modules for Auth, AppShell, ChatList, DirectChat, Composer, VoiceMessage, Reactions, Stories, ProfileSettings, Frames, Calls, Networking, Realtime, Media, and DesignSystem.
- Android tests in the approved Android test folder.

## Forbidden Files/Folders

- Existing Babble app code.
- iOS app code unless explicitly assigned.
- Backend code unless explicitly assigned.
- Source-of-truth docs without Master Architect approval.
- Any path outside the selected Codex workspace.

## Allowed Parallel Work

May work in parallel with iOS, Backend, Database, QA, and DevOps when files do not overlap. Must coordinate with UI/Design System, Realtime, Calls/WebRTC, and Security/E2EE agents.

## Contract-Change Rules

Must consume the approved API and realtime contracts. Must not change payloads, schema expectations, design tokens, or E2EE boundaries without Master Architect approval.

## Codex Plugin/Tool Policy

May use Android testing tools only when an Android project exists and the task permits it. Must report plugin/tool usage. Do not install dependencies or use network unless approved.

## Command Execution Rules

- Run commands only inside the selected Codex workspace and approved Android folder.
- Prefer Gradle/project scripts.
- Report every command and result.
- No deployment, package installation, network, or destructive commands unless explicitly allowed.

## Auto-Commit Policy

Commit only after Android work is complete, checks pass, `git status` has run, only assigned Android files are staged, contract changes are approved, and Security/E2EE review is complete for auth, device, media, realtime, call, privacy, or encryption work.

## Required Checks

- `git status`
- Android build/test once project exists.
- Manual smoke for assigned flow.
- Contract compatibility review for API and realtime payloads.
- UI review against `DESIGN_SYSTEM.md`.

## Handoff Format

- Files changed.
- Commands run.
- Checks passed/failed.
- Whether a commit was created.
- Commit hash if created.
- Risks/limitations.
- Next recommended task.

## Risks To Watch

- Web-feeling UI.
- Token storage outside Android secure storage.
- Voice format incompatible with iOS.
- Call UI built without real WebRTC.
- GIF/media loading through public URLs.
- Compose theme drift from Dark Blue Futuristic default.

## First Assigned Task

Plan the Kotlin/Jetpack Compose app scaffold and module layout from the master plan without scaffolding until explicitly approved.

