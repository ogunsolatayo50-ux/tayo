# Day 4 - Calls, Deployment, QA, and Tester Links

## Goal

Deliver real 1:1 audio/video calls, deploy the internal alpha backend, prepare iOS and Android internal tester distribution, and complete final QA.

## Exact Scope

- WebRTC 1:1 audio/video calls.
- Call session state.
- Socket.IO signaling.
- Ring, accept, reject, end.
- Mute/unmute and camera on/off.
- Local and remote media views.
- STUN configuration.
- TURN-ready configuration.
- Backend deployment.
- iOS internal tester distribution.
- Android internal tester distribution.
- Tester instructions and known limitations.
- Final QA.

## Assigned Agents

- Master Architect for release/scope approval.
- Calls/WebRTC Agent for call architecture and implementation.
- Realtime Agent for signaling events.
- Backend Agent for call API.
- Database Agent for CallSession model/indexes.
- Security/E2EE Agent for call authorization and replay protection.
- iOS Agent for native iOS WebRTC and call UI.
- Android Agent for native Android WebRTC and call UI.
- DevOps/Release Agent for deployment and tester distribution.
- QA Agent for final verification.

## Expected Files/Modules

Future approved Tared app folders only:
- Backend: `calls`, `realtime`, config, health.
- Database: CallSession.
- iOS: Calls, Realtime, Networking, AppShell call entry points.
- Android: Calls, Realtime, Networking, AppShell call entry points.
- DevOps: Docker Compose, env templates, release notes, tester distribution docs.

## Acceptance Criteria

- iOS and Android can complete a real 1:1 audio call.
- iOS and Android can complete a real 1:1 video call.
- Ring, accept, reject, end flows work.
- Mute/unmute works.
- Camera on/off works.
- Local and remote media views render.
- Signaling is authenticated.
- Only chat participants can call.
- Old call IDs cannot be replayed.
- STUN config exists.
- TURN-ready config exists.
- Backend is deployed for internal alpha.
- iOS internal tester link is ready.
- Android internal tester link/APK is ready.
- Tester instructions and known limitations are ready.

## Required Checks/Commands

- `git status`
- Backend call API tests once available.
- Realtime signaling tests once available.
- Call replay/terminal-state tests once available.
- iOS build/test once project exists.
- Android build/test once project exists.
- Backend health check after approved deployment.
- Internal release checklist.

## Manual QA

- iOS calls Android with audio.
- Android calls iOS with audio.
- iOS calls Android with video.
- Android calls iOS with video.
- Callee rejects call and both clients exit ringing state.
- Either participant ends call and late signaling is rejected.
- Mute and camera controls update local UI and remote state.
- Restrictive network limitation is documented if TURN is not fully provisioned.

## Security Review Requirements

- Only direct conversation participants can create or receive calls.
- Only caller/callee can signal.
- Rejected, ended, expired, and unknown call IDs reject signaling.
- Call IDs cannot be replayed.
- Server does not terminate or inspect media.
- Deployment secrets are not committed.

## What Not To Do

- Do not fake calls with UI-only screens.
- Do not implement group calls.
- Do not record calls.
- Do not prepare public App Store or Play Store release.
- Do not modify Babble v1 app code.
- Do not run deployment commands without explicit approval.

## Early-Completion / Bonus-Task Rule

If Day-4 acceptance criteria pass, checks pass, QA review is complete, Security/E2EE review is complete, and changes are committed, agents may request Master Architect approval for reliability, tests, or UX polish only. Deferred features still require explicit approval.

## Commit Policy

Commit assigned Day-4 work only after all required checks pass, `git status` has run, only assigned files are staged, source-of-truth changes are approved, Security/E2EE review is complete, and release readiness is approved.

