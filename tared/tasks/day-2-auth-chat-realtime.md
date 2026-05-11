# Day 2 - Auth, Chat, and Realtime Text

## Goal

Implement the alpha path for signup/login, sessions, users/devices, direct chat creation, chat list, direct chat screen, text composer, message send/list, Socket.IO auth, room authorization, realtime text, and basic profile.

## Exact Scope

- Backend auth/session.
- Users and devices.
- Direct conversations.
- Text message envelopes.
- Chat list and direct chat APIs.
- Socket auth and conversation room authorization.
- Native iOS and Android auth shell, chat list, direct chat, and text composer.
- Basic profile.

## Assigned Agents

- Master Architect for scope and contract decisions.
- Backend Agent for HTTP behavior.
- Database Agent for Day-2 models/indexes.
- Realtime Agent for socket auth and text events.
- Security/E2EE Agent for auth/device/session/privacy review.
- iOS Agent for native iOS Day-2 screens.
- Android Agent for native Android Day-2 screens.
- QA Agent for Day-2 acceptance.

## Expected Files/Modules

Future approved Tared app folders only:
- Backend: `auth`, `users`, `devices`, `conversations`, `messages`, `profile`, `realtime`, `health`.
- Database: User, Session, Device, Conversation, ConversationParticipant, Message, MessageRecipientState.
- iOS: Auth, AppShell, ChatList, DirectChat, Composer, Networking, Realtime.
- Android: Auth, AppShell, ChatList, DirectChat, Composer, Networking, Realtime.

## Acceptance Criteria

- A tester can sign up and log in.
- Sessions are issued and stored securely by native clients.
- User/device records exist.
- A tester can create or open a direct chat.
- Text messages persist in the message envelope model.
- Text messages appear in realtime.
- Unauthorized room access is rejected.
- Basic profile data loads.
- Critical auth/chat/message API tests pass.

## Required Checks/Commands

- `git status`
- Backend lint/typecheck/test scripts once available.
- iOS build/test once project exists.
- Android build/test once project exists.
- Realtime auth/room authorization tests once available.
- API contract review against `tared/docs/API_CONTRACT.md`.
- Realtime contract review against `tared/docs/REALTIME_CONTRACT.md`.

## Manual QA

- iOS signup/login.
- Android signup/login.
- iOS creates direct chat with Android tester.
- Android creates direct chat with iOS tester.
- iOS sends text to Android.
- Android sends text to iOS.
- Kill/reopen app and confirm chat list reloads.
- Attempt unauthorized room join and confirm rejection.

## Security Review Requirements

- Password hashing choice reviewed.
- Session token storage reviewed.
- Device model reviewed.
- Conversation participant authorization reviewed.
- No server behavior requires plaintext message inspection beyond alpha text envelope.

## What Not To Do

- Do not implement voice, GIFs, stories, frames, or calls on Day 2 unless Master Architect approves early foundation work.
- Do not modify Babble v1 app code.
- Do not change API/realtime/schema/E2EE contracts without approval.
- Do not introduce tracking, ads, or analytics surfaces.
- Do not use public media URL shortcuts.

## Early-Completion / Bonus-Task Rule

If Day-2 acceptance criteria pass, checks pass, QA review is complete, Security/E2EE review is complete, and changes are committed, agents may request Master Architect approval for Day-3 foundation or reliability/test bonus work.

## Commit Policy

Commit assigned Day-2 work only after all required checks pass, `git status` has run, only assigned files are staged, source-of-truth changes are approved, and Security/E2EE review is complete.

