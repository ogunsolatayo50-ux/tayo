# Tared Android

Native Android app for the Tared alpha, built with Kotlin and Jetpack Compose.

## Scope

This folder contains the Android alpha app shell and feature wiring:

- App entry point.
- Backend-wired signup, login, logout, and session restore.
- Protected navigation shell.
- User search and direct chat creation.
- Conversation list and direct chat text messaging.
- Realtime wrapper for the `/v2/realtime` Socket.IO namespace.
- Day-3 media/profile flows for voice placeholders, GIFs, stories, reactions, profile updates, and frames.
- Day-4 call UI, call state, call API methods, and realtime signaling.
- Placeholder WebRTC adapter boundary for the later native WebRTC implementation.
- Tared design tokens based on the Dark Blue Futuristic alpha direction.

Full native WebRTC media is not implemented in this folder yet.

## Required Local Tools

- JDK 17 with `JAVA_HOME` set and `java` on `PATH`.
- Android Studio or Android SDK command line tools.
- Android SDK platform 35.
- Android SDK build tools compatible with Android Gradle Plugin 8.7.3.

## Gradle Wrapper

This project includes a Gradle wrapper configured for Gradle 8.9:

```powershell
cd C:\Users\oguns\Desktop\babble\tared\apps\android
.\gradlew.bat --version
.\gradlew.bat tasks
.\gradlew.bat assembleDebug
```

On macOS/Linux:

```bash
cd /path/to/babble/tared/apps/android
./gradlew --version
./gradlew tasks
./gradlew assembleDebug
```

The first wrapper run may download Gradle from `services.gradle.org`.

## Android SDK Path

Do not commit `local.properties`. It is ignored because it contains machine-specific SDK paths.

If Android Studio does not create it automatically, copy `local.properties.example` to `local.properties` and set your SDK path:

```properties
sdk.dir=C\:\\Users\\YOUR_NAME\\AppData\\Local\\Android\\Sdk
```

## Release Notes

- Namespace and application ID must remain `com.tared.alpha` for the alpha scaffold.
- Required alpha permissions are declared in `app/src/main/AndroidManifest.xml`: `INTERNET`, `RECORD_AUDIO`, and `CAMERA`.
- Do not add signing keys, secrets, or machine-specific paths to this folder.
