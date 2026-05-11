# Tared iOS

Native SwiftUI scaffold for the Tared Native Alpha iOS app.

## Scope

This scaffold contains only the Day-1 native app foundation:
- SwiftUI app entry point.
- Auth gate with placeholder login/signup screens.
- Protected tab shell.
- Placeholder screens for chat list, direct chat, stories, calls, and profile/settings.
- Tared design tokens based on the Dark Blue Futuristic alpha theme.
- Small reusable UI primitives.

It does not implement auth, realtime messaging, voice, GIFs, stories upload, calls, or persistence yet.

## Open In Xcode

Open:

```bash
tared/apps/ios/Tared.xcodeproj
```

Recommended scheme:

```bash
Tared
```

## Verification

This scaffold was created from a Windows Codex workspace where Xcode and `xcodebuild` are not available. The first macOS/iOS agent should open the project in Xcode and run:

```bash
xcodebuild -project Tared.xcodeproj -scheme Tared -destination 'platform=iOS Simulator,name=iPhone 16' build
```

