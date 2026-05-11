# Tared Android

Native Android app scaffold for the Tared alpha.

## Scope

This folder contains the Kotlin + Jetpack Compose alpha app shell:

- App entry point
- Backend-wired signup/login/session restore
- Protected navigation shell
- User search and direct chat creation
- Conversation list and direct chat text messaging
- Realtime wrapper for the `/v2/realtime` Socket.IO namespace
- Story and call screens reserved for Day-3 and Day-4 implementation
- Tared design tokens based on the Dark Blue Futuristic alpha direction

Voice, GIFs, stories, media upload, calls, and full E2EE remain deferred to the assigned Day-3 and Day-4 tasks.

## Local Build

Install Android Studio with the Android SDK, then run:

```powershell
gradle -p tared/apps/android :app:assembleDebug
```

If Gradle is not installed globally, open this folder in Android Studio and let it sync the project before building.
