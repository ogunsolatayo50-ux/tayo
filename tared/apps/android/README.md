# Tared Android

Native Android scaffold for the Tared Day-1 alpha foundation.

## Scope

This folder contains only the Kotlin + Jetpack Compose app shell:

- App entry point
- Authentication placeholders
- Protected navigation shell
- Placeholder chat, story, profile, and call screens
- Tared design tokens based on the Dark Blue Futuristic alpha direction

Feature logic, network clients, realtime messaging, media, and WebRTC are intentionally deferred to the assigned Day-2 through Day-4 tasks.

## Local Build

Install Android Studio with the Android SDK, then run:

```powershell
gradle -p tared/apps/android :app:assembleDebug
```

If Gradle is not installed globally, open this folder in Android Studio and let it sync the project before building.
