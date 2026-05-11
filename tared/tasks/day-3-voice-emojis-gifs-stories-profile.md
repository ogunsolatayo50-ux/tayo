# Day 3 - Voice, Emojis, GIFs, Stories, Profile, and Frames

## Goal

Deliver Babble/Tared-style voice messages, emoji reactions, safe GIF upload/send/view, image stories, profile/settings, frame options, and private media access.

## Exact Scope

- Voice record/upload/play on iOS and Android.
- Tared-style voice bubble.
- Duration, play/pause, progress UI.
- Emoji reactions on text and voice messages.
- Safe GIF upload/send/view.
- GIF validation by MIME, extension, and GIF87a/GIF89a header.
- Private authenticated media access.
- Image stories upload/view/delete.
- 24h story expiry filtering.
- Profile/settings and frame options.

## Assigned Agents

- Master Architect for scope and approvals.
- Backend Agent for media, reactions, stories, profile, frames APIs.
- Database Agent for MediaObject, Reaction, Story, FrameOption updates.
- Realtime Agent for reaction and story events.
- Security/E2EE Agent for private media and upload validation review.
- UI/Design System Agent for voice bubble, reaction placement, GIF preview, stories, frames, settings.
- iOS Agent for native iOS media and UI.
- Android Agent for native Android media and UI.
- QA Agent for cross-platform Day-3 paths.

## Expected Files/Modules

Future approved Tared app folders only:
- Backend: `media`, `messages`, `stories`, `profile`, `frames`, `realtime`.
- Database: MediaObject, Reaction, Story, FrameOption.
- iOS: VoiceMessage, Reactions, Stories, ProfileSettings, Frames, Media, DirectChat.
- Android: VoiceMessage, Reactions, Stories, ProfileSettings, Frames, Media, DirectChat.

## Acceptance Criteria

- iOS user can send a voice message to Android user.
- Android user can send a voice message to iOS user.
- Voice uploads privately and plays back in chat.
- Voice bubble matches Tared/Babble premium style.
- Text and voice messages support emoji reactions.
- Sender and receiver can react.
- Receiver bubble emoji icon is positioned bottom-left.
- GIF upload validates MIME, extension, and GIF87a/GIF89a header.
- GIF media is privately accessible and displays in chat.
- Stories upload/view/delete works.
- Stories older than 24h are filtered out.
- Profile/settings/frame changes persist.

## Required Checks/Commands

- `git status`
- Backend media/reaction/story/profile tests once available.
- GIF validation tests once available.
- Private media authorization tests once available.
- iOS build/test once project exists.
- Android build/test once project exists.
- Manual media playback smoke.

## Manual QA

- iOS records and sends voice to Android.
- Android plays iOS voice and reacts.
- Android records and sends voice to iOS.
- iOS plays Android voice and reacts.
- Valid GIF sends and displays cross-platform.
- Invalid renamed non-GIF is rejected.
- Story upload/view/delete works on both platforms.
- Frame and theme preferences render in profile/chat surfaces.

## Security Review Requirements

- Media access requires conversation/story authorization.
- GIF validation checks MIME, extension, header, and size.
- No permanent public media URLs.
- Attachment schema remains encrypted-attachment-ready.
- Reactions require conversation membership.

## What Not To Do

- Do not add external GIF search integration.
- Do not implement group chats or group stories.
- Do not claim production E2EE for media.
- Do not modify Babble v1 app code.
- Do not change contracts without Master Architect approval.

## Early-Completion / Bonus-Task Rule

If Day-3 acceptance criteria pass, checks pass, QA review is complete, Security/E2EE review is complete, and changes are committed, agents may request Master Architect approval for Day-4 call foundation or reliability/test bonus work.

## Commit Policy

Commit assigned Day-3 work only after all required checks pass, `git status` has run, only assigned files are staged, source-of-truth changes are approved, and Security/E2EE review is complete.

