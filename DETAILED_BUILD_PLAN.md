# Babble Native Apps — Detailed Build Plan

**Target:** Production-grade native iOS (Swift/SwiftUI) + Android (Kotlin/Jetpack Compose)  
**Backend:** Existing `apps/api` (NestJS — do NOT modify)  
**Reference UI:** Existing `apps/web` (Next.js — do NOT modify)  
**Output directories:** `apps/ios/` · `apps/android/`

---

## Dependency Map

```
Phase 1 (Architecture)
  └── Phase 2 (Core Infrastructure)
        ├── Phase 3 (Problem Solutions)   ← can start after Phase 2 networking is done
        ├── Phase 4 (Voice System)        ← can start after Phase 2 auth + socket done
        ├── Phase 5 (Core Messaging)      ← requires Phase 2 fully done
        │     └── Phase 6 (User Features) ← requires Phase 5
        │           └── Phase 7 (UI/UX)   ← can be applied incrementally from Phase 5
        ├── Phase 8 (Content Filtering)   ← can run in parallel with Phase 5–7
        └── Phase 9 (Security)            ← applied throughout; final audit in Phase 9
Phase 10 (Testing & Deployment)           ← requires all phases complete
```

**Critical path:** 1 → 2 → 5 → 6 → 10  
**Can parallelize:** 3, 4, 7, 8, 9 (alongside 5–6 once Phase 2 is done)

---

## PHASE 1: Architecture Setup

**Timeline:** 3–4 days  
**Critical:** Yes — all other phases depend on this

### 1.1 iOS Project Structure

```
apps/ios/
├── Podfile                          # CocoaPods dependency manifest
├── Podfile.lock                     # Locked dependency versions
├── Babble.xcworkspace/              # Open this in Xcode (not .xcodeproj)
├── Babble.xcodeproj/
│   └── project.pbxproj              # Xcode project file
├── Babble/
│   ├── App/
│   │   ├── BabbleApp.swift          # @main entry point, AppDelegate
│   │   ├── AppState.swift           # Global observable state (auth, locale, theme)
│   │   └── RootView.swift           # Auth-gated root navigation
│   ├── Core/
│   │   ├── Network/
│   │   │   ├── APIClient.swift      # URLSession + certificate pinning
│   │   │   ├── Endpoints.swift      # All API endpoint definitions
│   │   │   └── SocketManager.swift  # Socket.IO (Starscream WebSocket)
│   │   ├── Security/
│   │   │   ├── KeychainManager.swift
│   │   │   ├── EncryptionService.swift   # AES-256-GCM + X25519 ECDH + HKDF
│   │   │   └── BiometricHelper.swift
│   │   ├── Database/
│   │   │   ├── CoreDataStack.swift
│   │   │   ├── MessageEntity+CoreData.swift
│   │   │   └── ChatEntity+CoreData.swift
│   │   ├── Models/
│   │   │   └── Models.swift         # All Codable domain models
│   │   └── Utils/
│   │       ├── DateUtils.swift
│   │       ├── ImageCache.swift
│   │       └── InputValidator.swift
│   ├── Features/
│   │   ├── Auth/
│   │   ├── Chat/
│   │   ├── Voice/
│   │   ├── Calls/
│   │   ├── Stories/
│   │   ├── Contacts/
│   │   ├── Profile/
│   │   ├── Settings/
│   │   └── Search/
│   ├── DesignSystem/
│   │   ├── Icons/                   # All custom SVG icons as SwiftUI shapes
│   │   ├── Theme.swift              # Colors, typography, spacing
│   │   ├── GlassMorphism.swift      # Frosted glass view modifier
│   │   ├── MessageBubble3D.swift    # 3D depth bubble component
│   │   └── AvatarFrame.swift        # Circular/Rhombus/Square/RoundedSquare
│   ├── Resources/
│   │   ├── Info.plist
│   │   ├── Assets.xcassets/
│   │   │   ├── AccentColor.colorset/
│   │   │   └── AppIcon.appiconset/
│   │   └── Localizations/           # 22 .lproj folders
│   └── Generated/
│       └── (Xcode-generated files)
├── BabbleTests/
│   ├── AuthTests.swift
│   ├── EncryptionTests.swift
│   ├── VoiceTests.swift
│   ├── SearchTests.swift
│   └── APIClientTests.swift
└── BabbleUITests/
    ├── AuthUITests.swift
    ├── ChatUITests.swift
    └── VoiceUITests.swift
```

### 1.2 Android Project Structure

```
apps/android/
├── build.gradle.kts                 # Root Gradle (plugin declarations)
├── settings.gradle.kts              # Module includes
├── gradle/
│   ├── libs.versions.toml           # Version catalog (all deps)
│   └── wrapper/
│       └── gradle-wrapper.properties
├── app/
│   ├── build.gradle.kts             # App-level: deps, buildTypes, flavors
│   ├── proguard-rules.pro           # R8 obfuscation rules
│   └── src/
│       ├── main/
│       │   ├── AndroidManifest.xml
│       │   ├── java/com/babble/app/
│       │   │   ├── BabbleApp.kt              # @HiltAndroidApp Application
│       │   │   ├── MainActivity.kt           # Single activity
│       │   │   ├── navigation/
│       │   │   │   └── BabbleNavGraph.kt
│       │   │   ├── core/
│       │   │   │   ├── model/Models.kt
│       │   │   │   ├── network/
│       │   │   │   │   ├── ApiService.kt     # Retrofit interface
│       │   │   │   │   ├── AuthInterceptor.kt
│       │   │   │   │   ├── CertificatePinner.kt
│       │   │   │   │   └── SocketManager.kt  # Socket.IO client
│       │   │   │   ├── database/
│       │   │   │   │   ├── BabbleDatabase.kt # Room database
│       │   │   │   │   ├── MessageDao.kt
│       │   │   │   │   └── ChatDao.kt
│       │   │   │   ├── security/
│       │   │   │   │   ├── TokenManager.kt   # EncryptedSharedPreferences
│       │   │   │   │   ├── EncryptionService.kt
│       │   │   │   │   └── BiometricHelper.kt
│       │   │   │   ├── di/
│       │   │   │   │   ├── NetworkModule.kt
│       │   │   │   │   ├── DatabaseModule.kt
│       │   │   │   │   └── SecurityModule.kt
│       │   │   │   └── ui/
│       │   │   │       └── theme/
│       │   │   │           ├── Theme.kt
│       │   │   │           ├── GlassMorphism.kt
│       │   │   │           └── Icons.kt      # Custom SVG icon composables
│       │   │   └── feature/
│       │   │       ├── auth/
│       │   │       ├── chat/
│       │   │       ├── voice/
│       │   │       ├── calls/
│       │   │       ├── stories/
│       │   │       ├── contacts/
│       │   │       ├── profile/
│       │   │       ├── settings/
│       │   │       └── search/
│       │   └── res/
│       │       ├── xml/
│       │       │   ├── shortcuts.xml
│       │       │   └── network_security_config.xml
│       │       ├── values/strings.xml         # English base
│       │       └── values-*/strings.xml       # 21 other languages
│       ├── test/                             # JUnit unit tests
│       └── androidTest/                      # Instrumented + Compose tests
```

### 1.3 iOS Dependencies (Podfile)

| Pod | Version | Purpose |
|-----|---------|---------|
| `Starscream` | `~> 4.0` | WebSocket (Socket.IO protocol) |
| `Alamofire` | `~> 5.9` | HTTP networking |
| `Kingfisher` | `~> 7.0` | Image caching |
| `GoogleWebRTC` | `~> 1.1` | Video/audio calls |
| `DSWaveformImage` | `~> 10.1` | Voice waveform rendering |
| `CryptoSwift` | `~> 1.8` | Supplemental crypto |
| `PhoneNumberKit` | `~> 3.7` | E.164 phone validation |
| `WhisperKit` (optional) | `~> 0.6` | On-device voice transcription |

### 1.4 Android Dependencies (libs.versions.toml)

| Library | Purpose |
|---------|---------|
| `compose-bom:2024.11` | Compose UI components |
| `hilt:2.52` | Dependency injection |
| `room:2.6.1` | Local SQLite (ORM) |
| `retrofit:2.11` | HTTP networking |
| `okhttp:4.12` | HTTP client + certificate pinning |
| `socket.io-client:2.1` | Real-time messaging |
| `webrtc-sdk:125.x` | Video/audio calls |
| `coil:2.7` | Image loading |
| `security-crypto:1.1` | EncryptedSharedPreferences |
| `biometric:1.2` | Fingerprint / Face unlock |
| `work-runtime:2.10` | Background tasks |
| `navigation-compose:2.8` | Compose navigation |
| `whisper.cpp` (JNI) | On-device transcription |

### 1.5 API Integration Map

All calls go to `apps/api` — base URL from `BuildConfig.API_BASE_URL` (iOS: `APIConfig.baseURL`).

| Feature | Endpoints used |
|---------|---------------|
| Auth | `POST /auth/signup`, `/auth/login`, `/auth/otp/send`, `/auth/otp/verify`, `/auth/refresh`, `DELETE /auth/logout` |
| Users | `GET /users`, `GET /users/me`, `PATCH /users/me`, `POST /users/avatar` |
| Chats | `GET /chats`, `POST /chats`, `GET /chats/:id` |
| Messages | `GET /messages/:chatId`, `POST /messages`, `POST /messages/upload`, `POST /messages/:id/reactions` |
| Stories | `GET /stories`, `POST /stories`, `POST /stories/:id/view`, `DELETE /stories/:id` |
| Contacts | `GET /contacts`, `POST /contacts/sync`, `POST /contacts/:id/invite` |
| Calls | `POST /calls/sessions`, `POST /calls/sessions/:id/accept`, `POST /calls/sessions/:id/end` |
| Media | `GET /media/messages/:key`, `GET /media/stories/:key` |
| Settings | `GET /users/me/settings`, `PATCH /users/me/settings` |

### 1.6 Local Database Schema (Core Data / Room)

```
ChatEntity
  id: String (PK)
  name: String
  isGroup: Bool
  lastMessage: String?
  lastMessageAt: Date?
  unreadCount: Int
  updatedAt: Date

MessageEntity
  id: String (PK)
  chatId: String (FK → ChatEntity)
  senderId: String?
  senderName: String
  content: String
  type: String          -- text | image | video | voice | file | system
  mediaStorageKey: String?
  mediaLocalPath: String?   -- locally cached file path
  voiceDuration: Int?
  voiceTranscript: String?  -- Whisper transcription
  category: String?         -- URGENT | ACTION | DECISION | FYI  (Phase 3)
  priority: String?         -- HIGH | NORMAL | LOW               (Phase 3)
  isSeen: Bool
  isDeleted: Bool
  createdAt: Date
  syncedAt: Date

ContactEntity
  id: String (PK)
  name: String
  phoneNumber: String
  contactUserId: String?
  inviteStatus: String
  syncedAt: Date

UserEntity
  id: String (PK)
  fullName: String
  phoneNumber: String
  username: String?
  avatarUrl: String?
  avatarLocalPath: String?
  bio: String?
```

### 1.7 Build Configuration

**iOS:**
- `Debug`: `API_BASE_URL=http://localhost:4000`, certificate pinning OFF
- `Release`: `API_BASE_URL=https://api.babble.app`, certificate pinning ON, bitcode OFF

**Android:**
- `debug` flavor: `API_BASE_URL=http://10.0.2.2:4000`, logging interceptor ON
- `release` flavor: `API_BASE_URL=https://api.babble.app`, R8 minify ON, logging OFF

### Phase 1 Success Criteria
- [ ] Both projects open and build without errors
- [ ] App launches to a placeholder screen
- [ ] API client makes a successful GET /users call
- [ ] Keychain / EncryptedSharedPreferences read/write verified
- [ ] Core Data / Room database initializes without migration errors

---

## PHASE 2: Core Infrastructure

**Timeline:** 4–5 days  
**Depends on:** Phase 1  
**Blocks:** All other phases

### 2.1 Socket.IO Real-Time Messaging

**iOS — `SocketManager.swift`**
```
connect(token:)           → ws://host?token=JWT
emit(event:data:)         → JSON encode + Socket.IO packet format "42[event, data]"
on(event:type:handler:)   → parse incoming "42[event, data]" payloads
reconnect()               → exponential backoff (max 10 attempts, 30s cap)
joinChat(chatId:)         → emit "joinChat" {chatId}
leaveChat(chatId:)        → emit "leaveChat" {chatId}
sendTyping(chatId:Bool:)  → emit "typing" {chatId, isTyping}
```

**Android — `SocketManager.kt`**
```kotlin
// Uses io.socket:socket.io-client
connect()                 // IO.socket(URI, opts) with token in auth map
emit(event, JSONObject)
on(event, handler)
off(event)
joinChat(chatId)
leaveChat(chatId)
sendTyping(chatId, isTyping)
emitCallEvent(event, payload)
```

**Events to handle (contract with server):**
- Inbound: `newMessage`, `messagesSeen`, `messageReceiptsUpdated`, `messageReactionsUpdated`, `messageUpdated`, `presenceUpdate`, `userTyping`, `call:ring`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:accept`, `call:reject`, `call:end`
- Outbound: `joinChat`, `leaveChat`, `typing`, all `call:*` events

### 2.2 Authentication

**Files to create:**
- iOS: `AuthService.swift`, `AuthViewModel.swift`, `LoginView.swift`, `SignupView.swift`, `OTPView.swift`
- Android: `AuthViewModel.kt`, `AuthScreen.kt`, `AuthRepository.kt`

**Flow:**
```
Signup: POST /auth/signup → save tokens → save user → navigate to main
Login:  POST /auth/login  → save tokens → save user → navigate to main
OTP:    POST /auth/otp/send → show OTP screen → POST /auth/otp/verify → save tokens
Refresh: POST /auth/refresh (called automatically by interceptor on 401)
Logout: DELETE /auth/logout → clear tokens → navigate to auth
```

**Token storage:**
- iOS: Keychain (`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`)
- Android: `EncryptedSharedPreferences` with AES256_GCM master key

**Validation rules (must match server DTOs):**
- Phone: E.164 regex `^\+[1-9]\d{6,14}$`
- Username: `^[a-zA-Z0-9_]{3,30}$`
- OTP: exactly 6 digits
- Password: min 8 chars (optional field)

### 2.3 API Client with Error Handling

**iOS — `APIClient.swift`**
```swift
// Automatically retries on 401 with token refresh (once)
// Maps HTTP status codes to typed APIError cases
// All requests go through a single shared URLSession
// Certificate pinning via URLSessionDelegate
```

**Android — `RetrofitClient` + `AuthInterceptor`**
```kotlin
// Authenticator (OkHttp) auto-refreshes token on 401
// HttpLoggingInterceptor in debug only
// CertificatePinner active in release builds
// All errors mapped to sealed Result<T, ApiError>
```

**Error types to handle:**
- `401 Unauthorized` → trigger token refresh or force logout
- `403 Forbidden` → show permission denied UI
- `404 Not Found` → show empty state
- `422 / 400 Validation` → surface field-level errors to UI
- `429 Rate Limited` → show retry countdown
- `5xx Server Error` → generic error + retry option
- `Network unreachable` → show offline banner

### 2.4 Local Database Setup

**iOS — Core Data**
```swift
// CoreDataStack.swift — NSPersistentContainer with merge policy
// Background context for writes, main context for reads
// NSFetchedResultsController for live chat/message lists
// Lightweight migration enabled for schema updates
```

**Android — Room**
```kotlin
// BabbleDatabase.kt — @Database(entities=[...], version=1)
// DAOs: ChatDao, MessageDao, ContactDao
// TypeConverters for Date, List<String>
// DatabaseModule (Hilt) provides singleton instance
```

### 2.5 Encryption Service

**Algorithm stack (Signal Protocol-inspired):**
```
Key Exchange:  X25519 ECDH (CryptoKit on iOS, Tink/BouncyCastle on Android)
KDF:           HKDF-SHA256
Symmetric:     AES-256-GCM (unique IV per message)
Auth Tag:      128-bit GCM tag
Key Backup:    scrypt + AES-256-GCM (password-derived)
Group Keys:    Per-chat random 256-bit key, distributed via ECDH to each member
```

**Files:**
- iOS: `EncryptionService.swift` (uses CryptoKit — no external dep)
- Android: `EncryptionService.kt` (uses `javax.crypto` + `java.security`)

**Tests required:**
- Round-trip encrypt/decrypt
- Wrong-key fails with auth error
- Tampered ciphertext throws
- Key backup/restore round-trip
- Wrong backup password throws
- Group key generation produces 32 random bytes

### Phase 2 Success Criteria
- [ ] User can sign up with phone number
- [ ] User can log in with phone/username
- [ ] OTP flow completes end-to-end
- [ ] JWT auto-refreshes on 401 without user seeing an error
- [ ] Socket connects immediately after login
- [ ] `newMessage` event received and logged in console
- [ ] Encryption round-trip test passes
- [ ] Messages persist in local DB and survive app restart

---

## PHASE 3: Major Problem Solutions

**Timeline:** 5–6 days  
**Depends on:** Phase 2 networking + local DB  
**Can parallelize with:** Phase 4 and Phase 5

### Problem 1: Unified Conversation Search

**What it solves:** Users can't find old messages, media, or contacts across all chats.

**Files:**
```
iOS:     Features/Search/SearchViewModel.swift
         Features/Search/SearchView.swift
         Features/Search/SearchResultRow.swift
Android: feature/search/SearchViewModel.kt
         feature/search/SearchScreen.kt
         feature/search/SearchResultItem.kt
```

**Implementation:**
```
Local full-text search:
  iOS:    NSPredicate on Core Data MessageEntity.content
  Android: Room FTS4 virtual table on messages (MATCH operator)

Remote search (for older messages not in local cache):
  GET /messages/:chatId?q=<query>   (if API supports it)

Filter types:
  - Text messages (keyword)
  - Media (images, videos, files)
  - Voice messages (search transcript)
  - Links
  - Contacts
  - Date range (this week / this month / custom)
  - From specific person

Semantic search (Phase 3 enhancement):
  - Store Whisper transcripts in MessageEntity.voiceTranscript
  - Include transcripts in FTS index
  - Rank results by relevance (recency × match frequency)
```

**API integration:** `GET /users?q=` for contact search

**Tests:**
- Search returns messages containing keyword
- FTS handles Unicode (Arabic, Chinese, Japanese)
- Search across multiple chats
- Empty query returns nothing
- Filter by media type works
- Filter by date range works

### Problem 2: Message Triage (Smart Inbox)

**What it solves:** High-volume chats bury important messages.

**Files:**
```
iOS:     Features/Chat/MessageTriageService.swift
         Features/Chat/SmartInboxView.swift
         Core/Models/MessageCategory.swift
Android: feature/chat/MessageTriageService.kt
         feature/chat/SmartInboxScreen.kt
         core/model/MessageCategory.kt
```

**Categories (match server schema):**
```
URGENT   → keywords: "urgent", "asap", "emergency", "now", "call me"
ACTION   → keywords: "please", "can you", "send me", "review", "approve"
DECISION → keywords: "decide", "vote", "should we", "pick one", "agree?"
FYI      → everything else
```

**Implementation:**
```
1. On message receive → run local classifier
2. Classifier checks:
   a. Explicit mentions (@you)
   b. Keyword pattern matching
   c. Message type (voice = higher attention)
   d. Sender relationship (contacts vs. unknown)
3. Assign category + priority to MessageEntity
4. Smart Inbox tab: filtered view showing URGENT + ACTION
5. Mark as reviewed to dismiss from smart inbox
```

**UI components:**
- Category badge on message bubble (colored pill)
- Smart Inbox screen (filtered list)
- Priority indicator (red dot for URGENT)
- Bulk "Mark all reviewed" action

### Problem 3: Availability Intelligence

**What it solves:** Users can't communicate their real availability status.

**Files:**
```
iOS:     Features/Settings/AvailabilityView.swift
         Features/Settings/AvailabilityViewModel.swift
Android: feature/settings/AvailabilityScreen.kt
         feature/settings/AvailabilityViewModel.kt
```

**Status types (from UserSettings schema):**
```
AVAILABLE  🟢  → Online, ready to chat
BUSY       🔴  → In a meeting or focused
DND        ⛔  → Do Not Disturb (mute all notifications)
AWAY       🟡  → Temporarily away
FOCUSING   🎯  → Deep work, no interruptions
IN_MEETING 📅  → Calendar-based auto status
OFFLINE    ⚫  → Manually set offline
```

**Features:**
- Manual status selection with emoji
- Custom status message (max 80 chars)
- Status expiry timer (1h / 4h / today / custom)
- Working hours definition (start time, end time, timezone)
- Auto-DND outside working hours
- Status visible to contacts in chat list (colored dot on avatar)

**API call:** `PATCH /users/me/settings` with `{ statusType, statusMessage, statusEmoji, statusExpiresAt, workingHoursStart, workingHoursEnd, timezone }`

### Problem 4: Smart Content Storage

**What it solves:** Media, files, and links are scattered and hard to find.

**Files:**
```
iOS:     Features/Chat/SharedContentView.swift
         Features/Chat/ContentIndexService.swift
Android: feature/chat/SharedContentScreen.kt
         feature/chat/ContentIndexService.kt
```

**Content types indexed (from ContentObject schema):**
```
image    → preview thumbnail + date + sender
video    → duration + thumbnail + date + sender
document → filename + size + type + date + sender
audio    → duration + date + sender
link     → URL + preview title + domain + date
music    → title + artist (from metadata) + duration
voice    → duration + transcript (if available)
```

**UI — Shared Content Panel (per-chat):**
```
Tab bar: Media | Files | Links | Audio | Voice
Grid view for media (3-column thumbnail grid)
List view for files/links/audio
Search within content
Download / Share actions
```

**Local indexing:**
```
iOS:    Core Data ContentObject entity (mirrors server schema)
Android: Room ContentObjectEntity
Sync:   on chat open → fetch /messages/:chatId → parse and index content objects
```

### Problem 5: Contact Sync + Invite System

**What it solves:** Users can't find friends or invite non-users.

**Files:**
```
iOS:     Features/Contacts/ContactSyncService.swift
         Features/Contacts/InviteView.swift
Android: feature/contacts/ContactSyncService.kt
         feature/contacts/InviteScreen.kt
```

**Sync flow:**
```
1. Request READ_CONTACTS permission
2. Read device contacts (name + all phone numbers)
3. Normalize phone numbers to E.164
4. POST /contacts/sync {contacts: [{name, phoneNumber}]} (max 500 per batch)
5. Response: {total, onBabble, contacts[]}
6. Show "X contacts are on Babble!"
7. Cache result in ContactEntity (local DB)
8. Re-sync on: app foreground, manual pull-to-refresh, 24h timer
```

**Invite flow:**
```
1. For non-Babble contacts: show "Invite" button
2. POST /contacts/:id/invite → server logs intent
3. UI: deep-link URL to App Store / Play Store
4. Share sheet: "Hey, I'm on Babble! Download: [link]"
5. Status: not_invited → pending → accepted
```

### Phase 3 Success Criteria
- [ ] Search returns results for a 3-char query in < 300ms
- [ ] FTS handles 1000+ messages without lag
- [ ] Smart inbox correctly categorizes URGENT messages
- [ ] Status changes visible to contacts within 2s
- [ ] Content panel shows all shared media in a chat
- [ ] Contact sync processes 500 contacts and identifies Babble users
- [ ] Invite link opens App Store / Play Store

---

## PHASE 4: Voice System (CRITICAL)

**Timeline:** 5–7 days  
**Depends on:** Phase 2 auth + socket  
**This is a premium differentiator — quality must be exceptional**

### 4.1 Voice Activation (App Icon Hold)

**iOS — Info.plist shortcut items:**
```xml
UIApplicationShortcutItems:
  - Type: "voiceMessage"
    Title: "Voice Message"
    Icon: UIApplicationShortcutIconTypeMicrophone
  - Type: "newChat"
    Title: "New Chat"
    Icon: UIApplicationShortcutIconTypeCompose
```

**iOS — AppDelegate:**
```swift
func application(_:performActionFor shortcutItem:completionHandler:) {
    switch shortcutItem.type {
    case "voiceMessage": navigate to VoiceQuickRecordView (modal)
    case "newChat":      navigate to NewChatView
    }
}
```

**Android — res/xml/shortcuts.xml:**
```xml
<shortcut android:shortcutId="voice_message">
  <intent android:data="babble://voice-record" />
</shortcut>
```

**VoiceQuickRecordView:**
- Auto-starts recording on appear (after mic permission)
- Large waveform visualization (full screen)
- Big timer (HH:MM:SS, monospaced)
- Two actions: Discard (trash icon) | Send (shows contact picker)
- Haptic feedback: heavy impact on start, success notification on send

### 4.2 Hold-to-Send Voice Messages (Telegram/WhatsApp UX)

**States:**
```
IDLE      → mic button at rest
RECORDING → user holds mic button
            • slide LEFT > 80pt → CANCEL (haptic: warning)
            • slide UP  > 80pt → LOCK (haptic: heavy)
            • release           → CANCEL
LOCKED    → user released, still recording
            • tap trash → CANCEL
            • tap send  → SEND
PREVIEW   → (optional) playback before send
```

**iOS — `VoiceRecorderView.swift`:**
```swift
// LongPressGesture + SimultaneousGesture(DragGesture)
// AVAudioRecorder with kAudioFormatMPEG4AAC, 48kHz, mono
// AVAudioSession: .record mode during recording, .playback after
// Real-time amplitude via recorder.updateMeters()
// Waveform bars: 20 bars, updated every 80ms
```

**Android — `VoiceRecorderBar.kt`:**
```kotlin
// detectDragGesturesAfterLongPress
// MediaRecorder (MPEG4 + AAC, 48000Hz)
// getMaxAmplitude() polled every 80ms for waveform
// Coroutine timer for duration counter
```

### 4.3 Voice Transcription (Whisper)

**iOS — WhisperKit:**
```swift
import WhisperKit
let whisper = try await WhisperKit(model: "openai/whisper-base.en")
let result = try await whisper.transcribe(audioPath: recordingURL.path)
// Store in MessageEntity.voiceTranscript
// Show in bubble as collapsible text
```

**Android — whisper.cpp via JNI:**
```kotlin
// Load whisper.cpp shared library (.so)
// WhisperContext.initFromFile("whisper-base.bin")
// WhisperContext.transcribe(audioData, params)
// Run on IO dispatcher (can take 1–3s)
// Store in MessageEntity.voiceTranscript
```

**Model:** `whisper-base` (~140MB) — auto-download on first use, stored in app's documents directory.  
**Privacy:** All transcription is on-device. Never sent to a server.

### 4.4 Custom Voice Message Bubble Design

**Visual spec:**
```
┌─────────────────────────────────────────┐
│  [▶]  ████▆▄▂▁▂▄▆████▆▄▂▁  00:42       │  ← my bubble (right, accent blue)
│  ─────────────────────────              │
│  "Hey, are you free this evening?"      │  ← transcript (collapsible, italic)
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│  [▶]  ████▆▄▂▁▂▄▆████▆▄▂▁  00:42       │  ← their bubble (left, surface gray)
│  ─────────────────────────              │
│  "Hey, are you free this evening?"      │
└─────────────────────────────────────────┘
```

**Waveform rendering:**
```
iOS:    DSWaveformImage library → generates waveform from audio file
        Render as horizontal bar chart with played/unplayed sections
        Played: accent color (#2A9FD6 or theme color)
        Unplayed: gray (30% opacity)

Android: Custom Canvas composable
        Read audio samples via MediaExtractor
        Downsample to 100 bars
        Draw with drawRoundRect
```

**Playback controls:**
- Play/pause toggle (custom SVG icons — see 4.5)
- Scrubbing (drag on waveform to seek)
- Speed selector: 1x / 1.5x / 2x (small pill button)
- Auto-advance to next voice message
- Background playback (continues when app backgrounded)

### 4.5 Custom SVG Icons for Voice System

**All icons must be CUSTOM — not from any icon library.**  
Create as vector assets (SVG → iOS: `Image(systemName:)` replacement / Android: `VectorDrawable`).

| Icon ID | Description | Use case |
|---------|-------------|---------|
| `voice_mic` | Solid microphone with sound waves | Mic button at rest |
| `voice_mic_active` | Microphone with animated waves | Recording state |
| `voice_mic_locked` | Microphone with lock symbol | Locked recording |
| `voice_send` | Paper plane with waveform tail | Send voice message |
| `voice_play` | Rounded triangle in circle | Play button in bubble |
| `voice_pause` | Two rounded bars in circle | Pause button in bubble |
| `voice_waveform` | Stylized audio waveform bars | Decorative waveform |
| `voice_transcript` | Waveform with text lines below | Transcript toggle |
| `voice_cancel` | X with swipe indicator | Cancel recording hint |
| `voice_lock` | Lock padlock | Lock recording hint |
| `voice_settings` | Microphone with gear | Voice settings |
| `voice_reaction` | Heart with waveform | Voice reaction |
| `voice_speed_1x` | "1×" in rounded rectangle | Speed selector |
| `voice_speed_1_5x` | "1.5×" in rounded rectangle | Speed selector |
| `voice_speed_2x` | "2×" in rounded rectangle | Speed selector |

**SVG spec:** 24×24px viewBox, 2px stroke weight, rounded linecap, filled variant for active states.

**iOS — `DesignSystem/Icons/VoiceIcons.swift`:**
```swift
struct VoiceMicIcon: Shape { /* path from SVG */ }
struct VoiceSendIcon: Shape { /* path from SVG */ }
// etc. — all implement Shape protocol for SwiftUI
// Usage: VoiceMicIcon().fill(Color("Accent")).frame(24)
```

**Android — `res/drawable/ic_voice_*.xml`:**
```xml
<!-- Custom VectorDrawable for each icon -->
<!-- Color: ?attr/colorPrimary (adapts to theme) -->
<!-- Usage: Icon(painterResource(R.drawable.ic_voice_mic), ...) -->
```

### 4.6 Voice Message Reactions

**What it is:** React to a voice message with a specific emotion-sound.

**Reactions available (no LGBT or skin tones — see Phase 8):**
```
❤️  Love    → small heart floats from bubble
😂  Funny   → laughing tears float
😮  Surprised → gasp animation
👍  Like    → thumbs up float
🔥  Fire    → flame animation
🎯  Point   → target animation
```

**Implementation:**
```
Long-press voice bubble → reaction picker appears (horizontal scroll)
Tap reaction → POST /messages/:id/reactions {emoji}
Server broadcasts messageReactionsUpdated event
Reaction count shown below bubble
```

### 4.7 Voice Playback Controls

**Player features:**
```
State machine: IDLE → LOADING → PLAYING → PAUSED → ENDED

iOS:  AVAudioPlayer with AVAudioSession (.playback, withDuck: true)
Android: MediaPlayer or ExoPlayer (for HLS/adaptive later)

Seek: update progress bar position, seek to time
Speed: setRate(1.0 / 1.5 / 2.0) — iOS native / Android MediaPlayer.setPlaybackParams
Background: continue playing when app backgrounded (iOS: AVAudioSession, Android: foreground service)
Auto-advance: when a voice message ends, auto-play next voice message in chat
Spatial: for future: enable Spatial Audio (iOS 15+ Headphones)
```

### Phase 4 Success Criteria
- [ ] App icon hold opens voice recorder within 200ms
- [ ] Hold-to-record captures audio starting < 100ms after touch
- [ ] Slide-to-cancel works reliably with haptic feedback
- [ ] Slide-to-lock stays locked correctly
- [ ] Waveform animates in real-time during recording
- [ ] Recording uploads and appears in chat as voice bubble
- [ ] Voice bubble plays back with accurate progress bar
- [ ] Transcript appears below waveform (may take 2–5s on first use)
- [ ] All 15 custom SVG icons render at correct size/color
- [ ] Speed controls work (1x / 1.5x / 2x)
- [ ] Background playback continues when app goes background

---

## PHASE 5: Core Messaging Features

**Timeline:** 4–5 days  
**Depends on:** Phase 2 fully complete  
**Builds on top of:** Phase 4 voice system

### 5.1 Chat List with Real-Time Updates

**Files:**
- iOS: `ChatsViewModel.swift`, `ChatsListView.swift`, `ChatRowView.swift`
- Android: `ChatsViewModel.kt`, `ChatsScreen.kt`, `ChatListItem.kt`

**Features:**
```
- Load chats: GET /chats → list ordered by lastMessageAt DESC
- Real-time: socket newMessage event → update lastMessage + bubble unread badge
- Pull-to-refresh
- Search/filter (local, not remote)
- Long-press → mute / pin / delete chat
- Unread count badge per chat
- Typing indicator in chat list ("John is typing…")
- Swipe actions:
    Left swipe → archive
    Right swipe → mark as read
```

**Performance:**
```
iOS:    LazyVStack + cached NSFetchedResultsController for 0 re-renders
Android: LazyColumn with stable keys, DiffUtil (Room LiveData)
```

### 5.2 Chat Conversation — All Message Types

**Message types to render:**
```
text    → standard bubble (left/right aligned)
image   → thumbnail with tap-to-fullscreen, KingFisher/Coil async load
video   → thumbnail + play icon, tap opens fullscreen player
voice   → custom voice bubble (Phase 4)
file    → filename + size + download button
system  → center-aligned gray text ("John joined the group")
deleted → italic "Message deleted" placeholder
```

**Features:**
```
Pagination: load 30 messages, scroll-to-top loads more (cursor-based)
Real-time: newMessage appended at bottom, auto-scroll if near bottom
Reply: long-press → reply → shows quoted bubble above input
Edit: long-press → edit (only own text messages)
Delete: long-press → delete for me / delete for everyone
Forward: long-press → forward to another chat
Copy: long-press → copy text
Save: long-press → save to Saved Messages
Reactions: long-press → reaction picker (6 reactions, see Phase 8)
```

### 5.3 Typing Indicators

```
iOS:    withAnimation(.easeInOut) { show 3 animated dots }
Android: AnimatedVisibility { TypingIndicator() }

Socket events:
  Send: emit("typing", {chatId, isTyping: true})
  Stop: auto-stop after 2s of no typing (debounce)
  Receive: "userTyping" → show "{name} is typing…" in topbar
```

### 5.4 Read Receipts

```
Single message delivery status:
  • Sending:   single clock ⏱ (gray)
  • Sent:      single check ✓ (gray)
  • Delivered: double check ✓✓ (gray)
  • Seen:      double check ✓✓ (accent blue)

Implementation:
  POST /messages/:chatId/seen when chat opens + each new message
  Listen to "messageReceiptsUpdated" event
  Update local DB MessageEntity.isSeen
```

### 5.5 User Presence

```
Online: green dot on avatar (if lastSeen < 30s ago)
Offline: no dot
Last seen: "last seen today at 3:42 PM"

Source: presenceUpdate socket event → {userId, online, lastSeen}
Respect privacy settings (lastSeenPrivacy: everyone/contacts/nobody)
```

### Phase 5 Success Criteria
- [ ] Chat list loads in < 500ms with 50+ chats
- [ ] New message appears in < 200ms of being sent
- [ ] All 7 message types render correctly
- [ ] Long-press menu shows all actions
- [ ] Reply thread shows quoted message
- [ ] Edit updates message in real-time
- [ ] Typing indicator shows within 200ms
- [ ] Read receipts update correctly
- [ ] Scroll-to-load-more works for 200+ messages

---

## PHASE 6: User Features

**Timeline:** 3–4 days  
**Depends on:** Phase 5

### 6.1 User Profile with Avatars

**Files:**
- iOS: `ProfileView.swift`, `ProfileViewModel.swift`, `AvatarPickerView.swift`
- Android: `ProfileScreen.kt`, `ProfileViewModel.kt`

**Features:**
```
View profile: full name, username, bio, phone, avatar
Edit profile: PATCH /users/me (fullName, username, bio)
Change avatar: PhotosPicker → crop to 1:1 → compress to WEBP → POST /users/avatar
Avatar frames: circular (default), rhombus, square, rounded-square (Phase 7)
AI avatar art: redirect to web app feature (out of scope for native MVP)
```

### 6.2 Settings (All Options)

**Sections:**
```
Profile (→ ProfileView)
Availability (→ AvailabilityView)
Language (22 languages via Localizations/DataStore)
Theme (system/light/dark)
Notifications (toggle per chat, global mute, sounds)
Privacy (last seen, profile photo visibility, read receipts)
Security (biometric lock, change password, active sessions)
Storage (local cache size, auto-download settings)
About (version, privacy policy, terms)
Log Out (destructive, confirm dialog)
```

### 6.3 Stories

**Features:**
```
Create: pick image from gallery → optional caption → POST /stories
View:   GET /stories → group by user → story viewer (fullscreen)
        Progress bars (5s per story)
        Tap left = previous, tap right = next
        Swipe down = dismiss
        POST /stories/:id/view on open
Delete: swipe up on own story → confirm → DELETE /stories/:id
Expiry: auto-hide stories past expiresAt (24h from server)
```

### 6.4 Contact Management

See Phase 3, Problem 5. Additional features in Phase 6:
```
- Block contact (prevent messages, hide from search)
- Report contact (flag for review)
- Remove from contacts
- Start chat directly from contact detail
- View shared media with contact
```

### 6.5 Smart Inbox Filtering

UI built on Phase 3 triage data:
```
Tabs: All | Urgent | Unread | Muted
Sort: Most Recent | Priority
Filter by: contact group, date range, message type
```

### Phase 6 Success Criteria
- [ ] Profile edit saves and reflects immediately
- [ ] Avatar upload completes in < 5s on LTE
- [ ] All 22 languages selectable, UI updates immediately
- [ ] Stories load, play 5s each, advance automatically
- [ ] Contact block prevents receiving messages
- [ ] Smart inbox shows correct filtered chats

---

## PHASE 7: UI/UX Design System

**Timeline:** 4–5 days (can run in parallel with Phase 5–6)  
**This phase applies design polish incrementally — it doesn't block functionality**

### 7.1 Glassmorphic Backgrounds

**Spec:** Frosted glass effect on all screens (translucent blur over gradient).

**iOS — `GlassMorphism.swift`:**
```swift
struct GlassBackground: ViewModifier {
    func body(content: Content) -> some View {
        content
            .background(
                ZStack {
                    Color.clear
                    Rectangle()
                        .fill(.ultraThinMaterial)
                        .blur(radius: 0.5)
                }
            )
            .overlay(Rectangle().stroke(Color.white.opacity(0.15), lineWidth: 0.5))
    }
}
extension View { func glassBackground() -> some View { modifier(GlassBackground()) } }
```

**Android — `GlassMorphism.kt`:**
```kotlin
// RenderScript blur (API 31+) or compose Blur modifier
// BlurredBackground composable wraps content with:
//   background(brush = glassGradient)
//   + BlurMaskFilter if supported
```

**Applied to:** Navigation bars, message input bar, call controls, modals, action sheets.

### 7.2 3D Message Bubbles

**Visual spec:** Subtle drop shadow + inner highlight = depth effect.

```
Outer shadow: offset(x:0, y:2), blur:8, color:black@12%
Inner top highlight: 1px white line at top of bubble, opacity 40%
Corner radius: 18pt (all), 4pt (own-bottom-right or other-bottom-left)
Gradient: subtle 5% lighter at top → same color at bottom
```

**iOS — `MessageBubble3D.swift`:**
```swift
struct MessageBubble3D: ViewModifier {
    let isMine: Bool
    func body(content: Content) -> some View {
        content
            .background(bubbleBackground)
            .clipShape(BubbleShape(isMine: isMine))
            .shadow(color: .black.opacity(0.12), radius: 4, x: 0, y: 2)
            .overlay(BubbleHighlight(isMine: isMine))
    }
}
```

**Android:**
```kotlin
@Composable
fun MessageBubble3D(isMine: Boolean, content: @Composable () -> Unit) {
    // Custom shape with single-corner-reduction
    // Brush with subtle gradient
    // Shadow via elevation + shadow(...)
}
```

### 7.3 Avatar Frame Options

**Options:** Circular (default) · Rhombus · Square · Rounded Square

**iOS — `AvatarFrame.swift`:**
```swift
enum AvatarFrameStyle: String { case circle, rhombus, square, roundedSquare }
struct FramedAvatar: View {
    let style: AvatarFrameStyle
    // circle: .clipShape(Circle())
    // rhombus: .rotationEffect(.degrees(45)) + .clipShape(Rectangle()) + .rotationEffect(.degrees(-45))
    // square: .clipShape(Rectangle())
    // roundedSquare: .clipShape(RoundedRectangle(cornerRadius: 12))
}
```

**Source of truth:** `UserSettings.profileFrameStyle` from server.

### 7.4 Theme Colors

**Base palette:**
```
Accent (primary):  #2A9FD6  — Babble blue (all interactive elements)
Dark accent:       #1A6F9A  — Pressed state
Light accent:      #EFF9FF  — Backgrounds, chips
Surface:           #F5F7FA  — App background
Surface elevated:  #FFFFFF  — Cards, modals
Text primary:      #1F2937
Text secondary:    #6B7280
Text tertiary:     #9CA3AF
Error:             #EF4444
Success:           #22C55E
Warning:           #F59E0B
Dark theme bg:     #121212
Dark card:         #1E1E1E
```

**User-selectable accent colors (Settings → Appearance):**
```swift
enum ThemeColor: String, CaseIterable {
    case babbleBlue   = "#2A9FD6"  // default
    case charcoal     = "#3E3E3E"
    case ocean        = "#0099FF"
    case forest       = "#22C55E"
    case sunset       = "#F97316"
    case rose         = "#EC4899"
    case violet       = "#8B5CF6"
}
```

### 7.5 Localization (22 Languages)

**iOS — 22 `.lproj` folders in `Resources/Localizations/`:**
```
en.lproj/Localizable.strings  ← base
ar.lproj/Localizable.strings  ← RTL
he.lproj/Localizable.strings  ← RTL
de.lproj/Localizable.strings
es.lproj/Localizable.strings
fr.lproj/Localizable.strings
...etc for all 22 languages
```

**Android — `res/values-*/strings.xml`:**
```
values/           ← English base
values-ar/        ← Arabic (RTL — add android:layoutDirection="locale" to root)
values-he/        ← Hebrew (RTL)
values-de/
values-es/
values-fr/
...etc
```

**RTL support:**
- iOS: `Environment(\.layoutDirection, isRTL ? .rightToLeft : .leftToRight)`
- Android: `LocalLayoutDirection provides LayoutDirection.Rtl` for ar/he
- Arabic and Hebrew only require RTL

### 7.6 Custom SVG Icons (Full App)

All app icons are custom SVGs (not system icons). In addition to Phase 4 voice icons:

| Category | Icons |
|----------|-------|
| Navigation | chats, contacts, calls, stories, settings |
| Chat actions | send, attach, emoji, camera, voice, more |
| Message types | text, image, video, file, voice, location |
| Status | online, offline, busy, away, dnd, focusing |
| Reactions | ❤️ 😂 😮 👍 🔥 🎯 (6 total — filtered set) |
| UI elements | back-arrow, close, search, filter, sort, check, checkmark-double |
| Avatar frames | circle, rhombus, square, rounded-square indicators |

**Total custom icons: ~50**

### Phase 7 Success Criteria
- [ ] Glass effect visible on input bar, modals, nav
- [ ] All message bubbles show subtle 3D depth
- [ ] Avatar frames render in all 4 styles
- [ ] Accent color changes apply across entire app instantly
- [ ] All 22 languages render without layout breaks
- [ ] Arabic/Hebrew display RTL correctly
- [ ] All 50 custom icons render sharply at all screen densities

---

## PHASE 8: Content Filtering

**Timeline:** 2–3 days  
**Can run in parallel with Phase 5–7**

### 8.1 Emoji Filtering

**Policy:** Display only safe, universally accepted emojis. Exclude:
- Skin tone modifiers (🏽 🏼 🏻 🏾 🏿)
- Rainbow/pride flags (🏳️‍🌈)
- Gender-ambiguous couples/family (👨‍👨‍👧 👩‍👩‍👦)
- Explicit or suggestive gestures

**Safe emoji list implementation:**
```swift
// iOS — EmojiFilterService.swift
let BLOCKED_EMOJI_SEQUENCES: Set<String> = [
    "\u{1F3F3}\u{FE0F}\u{200D}\u{1F308}", // 🏳️‍🌈
    // ... complete list
]
let SKIN_TONE_MODIFIERS: Set<Unicode.Scalar> = [
    "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"
]

func isSafeEmoji(_ emoji: String) -> Bool {
    !BLOCKED_EMOJI_SEQUENCES.contains(emoji) &&
    !emoji.unicodeScalars.contains { SKIN_TONE_MODIFIERS.contains($0) }
}
```

**Reaction picker:** Pre-defined safe list only (6 reactions: ❤️ 😂 😮 👍 🔥 🎯).

**Emoji keyboard override:**
- iOS: Custom `EmojiPickerView` with filtered grid (no system emoji picker)
- Android: Custom `EmojiPickerBottomSheet` with filtered grid

### 8.2 GIF Filtering

**Policy:** No sexual, pornographic, racy, or suggestive GIFs.

**Implementation (if GIFs are added to the app):**
```
Option A: Use Tenor API with contentfilter=high parameter
  GET https://tenor.googleapis.com/v2/search?q={query}&contentfilter=high

Option B: Local blocklist of known category IDs from Tenor/Giphy
Option C: Server-side proxy — all GIF searches go through /media/gifs?q= on the API
         Server adds contentfilter, server-side caches results
         → Preferred: keeps API key server-side
```

**Note:** GIF sharing is a Phase 6+ feature. This filter is pre-emptive for when it's added.

### 8.3 Content Moderation

**Client-side checks:**
```
Text messages:    Local profanity filter (configurable word list)
Image upload:     Check file MIME type (image/jpeg, image/png, image/webp only)
                  Check file size (max from MAX_UPLOAD_MB env var)
File upload:      Allowlist of safe MIME types
                  Block: .exe .bat .sh .app .apk .dmg .pkg
Voice upload:     Audio MIME types only
URL preview:      Only render http/https links, never file:// or javascript:
```

**Server-side (already handled by API):**
- Multer MIME validation
- Sharp image processing (strips EXIF data)
- File size limits via `MAX_UPLOAD_MB`

### Phase 8 Success Criteria
- [ ] Reaction picker shows exactly 6 safe reactions
- [ ] Custom emoji picker excludes blocked sequences
- [ ] Skin tone modifier emojis are not selectable
- [ ] File upload rejects .exe and other dangerous types
- [ ] Image upload accepts only image/* types
- [ ] GIF search (if implemented) returns safe results only

---

## PHASE 9: Security & Performance

**Timeline:** 3–4 days (security hardening applied throughout, this phase is final audit)  
**Can start after Phase 2; applied incrementally**

### 9.1 End-to-End Encryption (Signal Protocol)

Already scaffolded in Phase 2. Final implementation:

```
Per-message encryption (direct chats):
1. On first message to a user → derive session key via X25519 ECDH
2. Encrypt message content → EncryptedPayload {ciphertext, iv, tag, keyId}
3. Store session key in Keychain/EncryptedSharedPreferences (never in DB)
4. Server stores only encrypted blobs — never sees plaintext

Group chat encryption:
1. Group creator generates random 256-bit group key
2. Encrypts group key for each member using their public identity key
3. Each member stores their copy in Keychain
4. All messages encrypted with shared group key

Key rotation:
1. Per-session ephemeral keys (new X25519 key pair per chat session)
2. Group key rotated when member leaves
3. Forward secrecy: old keys deleted after use
```

### 9.2 Certificate Pinning

**iOS (already in APIClient.swift):**
```swift
// URLSessionDelegate.urlSession(_:didReceive:completionHandler:)
// SHA-256 hash of server public key
// Fallback pin for certificate rotation
// Disabled in DEBUG builds
```

**Android (res/xml/network_security_config.xml):**
```xml
<pin-set expiration="2027-01-01">
    <pin digest="SHA-256">PRIMARY_HASH=</pin>
    <pin digest="SHA-256">BACKUP_HASH=</pin>
</pin-set>
```

**Key delivery:** Pins are stored in source code and updated via app update. Server rotation requires 2-pin overlap period.

### 9.3 Rate Limiting (Client-Side)

```
API call throttling:
  Per-endpoint limits (mirrors server limits):
    /auth/otp/send:    max 3 calls per 60s (local counter)
    /auth/login:       max 10 calls per 60s
    /messages:         max 60 calls per 10s
    /contacts/sync:    max 1 call per hour

Socket event throttling:
  typing events:       max 1 per 2s (debounce)
  call:ring events:    max 1 per 10s
```

### 9.4 Input Validation

```
All user inputs sanitized before sending:
  Text messages: trim whitespace, max 4000 chars
  Phone numbers: E.164 regex validation
  Usernames:     alphanumeric + underscore, 3–30 chars
  Filenames:     strip path separators, max 255 chars
  URLs:          only http/https schemes allowed

No raw user input in SQL queries (all via Room/Core Data predicates)
No raw user input in shell commands (no shell commands at all)
```

### 9.5 Biometric Authentication

**Lock app flow:**
```
On app background > 5 minutes:
  → require biometric on next foreground
  → show blurred screenshot as background (no sensitive content visible)

iOS: LAContext.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics)
Android: BiometricPrompt.authenticate(promptInfo)
Fallback: device passcode/PIN
```

### 9.6 Performance Optimization

**iOS:**
```
Image loading:    Kingfisher with disk+memory cache, progressive loading
List rendering:   LazyVStack with explicit IDs (not ForEach over array index)
Message decoding: Codable on background thread (Task { await ... })
Socket parsing:   Background queue for JSON deserialization
Memory:           Instruments Allocations profiling target: < 80MB steady state
Battery:          reduce socket polling, coalesce notifications
```

**Android:**
```
Image loading:    Coil with memory + disk cache (diskCacheSize: 50MB)
List rendering:   LazyColumn with key = message.id
Coroutines:       IO dispatcher for all network/DB, Main for UI updates
Room:             executeAsync for all writes, never on Main thread
WorkManager:      ContactSync, token refresh (replaces AlarmManager)
Memory target:    < 100MB heap in steady state
```

### 9.7 Security Checklist (Pre-Release)

- [ ] ENCRYPTION_MASTER_KEY set in CI secrets (not in source)
- [ ] Certificate pins extracted from production server cert
- [ ] No hardcoded API keys or secrets in source
- [ ] ProGuard/R8 obfuscation verified (no class name leakage)
- [ ] Debuggable flag set to false in release build
- [ ] Network traffic inspection blocked (certificate pinning)
- [ ] Jailbreak/root detection (optional: SafetyNet for Android)
- [ ] Screenshot prevention in sensitive screens (Android: FLAG_SECURE)
- [ ] Clipboard cleared after copy of sensitive data (5s timer)

### Phase 9 Success Criteria
- [ ] Encrypted message cannot be read without session key
- [ ] Certificate pinning blocks mitmproxy/Charles on release build
- [ ] API rate limiting prevents > 3 OTP sends per minute
- [ ] App requires biometric after 5-minute background
- [ ] App scrolls 200+ messages at 60fps with no dropped frames
- [ ] Memory stays < 100MB during 30-minute chat session
- [ ] App passes OWASP Mobile Top 10 checklist

---

## PHASE 10: Testing & Deployment

**Timeline:** 4–5 days  
**Depends on:** All phases complete

### 10.1 iOS Tests

**Unit tests (XCTest):**

| Test file | What it tests |
|-----------|--------------|
| `AuthViewModelTests` | E.164 validation, empty identifier, OTP length, biometric |
| `EncryptionTests` | Round-trip, wrong key fails, unique IVs, backup/restore |
| `VoiceRecorderTests` | Start/stop produces valid file, cancel deletes file, duration count |
| `SearchTests` | Full-text returns results, filters, empty query, Unicode |
| `MessageTriageTests` | URGENT keywords categorize correctly, FYI as default |
| `APIClientTests` | 401 triggers refresh, 429 shows retry, 5xx shows generic error |
| `ContactSyncTests` | E.164 normalization, batch limit of 500 |

**UI tests (XCUITest):**

| Test file | What it tests |
|-----------|--------------|
| `AuthUITests` | Full signup flow, full login flow, OTP entry |
| `ChatUITests` | Send text, send voice, reply, delete message |
| `VoiceUITests` | Hold-to-record, slide-to-cancel, locked mode send |

**Performance tests:**
```swift
// XCTMetric([.wallClockTime, .memoryPhysical])
// Chat list load: < 500ms with 50 chats
// Message render: < 16ms per frame (60fps)
// Voice recording start: < 100ms
```

### 10.2 Android Tests

**Unit tests (JUnit + MockK):**

| Test file | What it tests |
|-----------|--------------|
| `AuthViewModelTest` | Same scenarios as iOS |
| `EncryptionServiceTest` | Same as iOS |
| `VoiceRecorderTest` | MediaRecorder lifecycle, amplitude |
| `ContactSyncServiceTest` | Phone number normalization, batch split |
| `MessageTriageServiceTest` | Category classification |
| `TokenManagerTest` | Save/load/clear tokens from EncryptedSharedPreferences |

**Instrumented tests (Espresso + Compose):**

| Test file | What it tests |
|-----------|--------------|
| `AuthScreenTest` | Signup flow, login flow, OTP entry |
| `ChatScreenTest` | Send message, long-press menu, reply |
| `VoiceRecorderBarTest` | Hold, slide, lock interactions |

**Compose UI tests:**
```kotlin
// composeTestRule.onNodeWithTag("voice_mic").performTouchInput { longClick() }
// composeTestRule.onNodeWithText("00:05").assertIsDisplayed()
```

### 10.3 Security Tests

**Automated:**
```
iOS:    XCTest for input validation (XSS strings, SQL injection patterns)
Android: Instrumented test: verify FLAG_SECURE on call screen

Manual (pre-release checklist):
  □ Charles Proxy: certificate pinning blocks MITM in release build
  □ Static analysis: MobSF scan (no hardcoded secrets, no http:// in production)
  □ Binary analysis: class-dump (iOS) / jadx (Android) — no API keys visible
  □ Network scan: Wireshark on release build — all traffic is TLS 1.3
```

### 10.4 Performance Tests

```
Target metrics:
  App cold start:          < 2 seconds (to usable screen)
  Chat list first load:    < 500ms
  Message send RTT:        < 200ms (sent + appears in chat)
  Voice recording start:   < 100ms
  Image load (LTE):        < 1 second (from cache: < 50ms)
  Memory (steady state):   < 100MB
  Battery drain (1h chat): < 5% on iPhone 14 / Pixel 8

Test tools:
  iOS:    Instruments (Time Profiler, Allocations, Energy Log)
  Android: Android Studio Profiler (CPU, Memory, Energy)
```

### 10.5 iOS Build Configuration

```
Signing:
  Development: automatic signing (personal team or org team)
  Distribution: Distribution certificate + provisioning profile

App Store Connect:
  Bundle ID: com.babble.app
  Capabilities: Push Notifications, Background Modes (audio, voip, fetch, remote-notification)
  App Privacy labels: full disclosure of data collected

TestFlight:
  Export method: app-store
  fastlane match for cert management (recommended)

Archive command:
  xcodebuild archive -workspace Babble.xcworkspace -scheme Babble \
    -archivePath Babble.xcarchive -configuration Release
  xcodebuild -exportArchive -archivePath Babble.xcarchive \
    -exportPath ./dist -exportOptionsPlist ExportOptions.plist
```

### 10.6 Android Build Configuration

```
Signing:
  keystore: babble-release.keystore (store in CI secrets, NOT in repo)
  ~/.gradle/gradle.properties:
    BABBLE_KEYSTORE_PATH=...
    BABBLE_KEY_ALIAS=babble
    BABBLE_KEY_PASSWORD=...

Release build:
  ./gradlew assembleRelease        # APK
  ./gradlew bundleRelease          # AAB (required for Play Store)

Play Store:
  Package name: com.babble.app
  Permissions declared: RECORD_AUDIO, CAMERA, READ_CONTACTS
  Data Safety section: complete all fields

Firebase Crashlytics (recommended):
  google-services.json in app/ directory
  implementation 'com.google.firebase:firebase-crashlytics'
  crashlytics.setCrashlyticsCollectionEnabled(!BuildConfig.IS_DEBUG)
```

### 10.7 Deployment Checklist

**Pre-submission (both platforms):**
- [ ] All unit tests pass
- [ ] All UI tests pass
- [ ] No hardcoded secrets in source (grep for "secret", "password", "api_key")
- [ ] Certificate pins set for production server
- [ ] API base URL points to production (`https://api.babble.app`)
- [ ] Analytics / crash reporting configured
- [ ] Privacy policy URL accessible
- [ ] Terms of service URL accessible
- [ ] App icon all sizes generated
- [ ] Screenshots for all required device sizes
- [ ] Version number and build number incremented

**iOS specific:**
- [ ] Provisioning profiles valid and non-expired
- [ ] All `NSUsageDescription` keys present in Info.plist
- [ ] Background modes enabled in Xcode capabilities
- [ ] Push notification entitlement added
- [ ] App passes App Store Review Guidelines §4.2 (no placeholder content)

**Android specific:**
- [ ] AAB generated (not APK) for Play Store
- [ ] `google-play-services.json` present
- [ ] ProGuard rules tested (no runtime class-not-found errors)
- [ ] Target API level 35 (Android 15)
- [ ] Data Safety declaration complete in Play Console
- [ ] Adaptive icon works on all launcher shapes

---

## Parallelization Strategy

```
Week 1:
  Developer A (iOS):    Phase 1 iOS setup + Phase 2 networking/auth
  Developer B (Android): Phase 1 Android setup + Phase 2 networking/auth

Week 2:
  Developer A:  Phase 4 Voice system (iOS)
  Developer B:  Phase 4 Voice system (Android)
  Can start in parallel: Phase 3 (both devs, shared logic)

Week 3:
  Developer A:  Phase 5 Core messaging (iOS)
  Developer B:  Phase 5 Core messaging (Android)
  Both apply Phase 7 design system incrementally

Week 4:
  Both:         Phase 6 User features
                Phase 8 Content filtering (2 days, can be one dev)
                Phase 9 Security audit

Week 5:
  Both:         Phase 10 Testing + bug fixes + deployment prep

Total estimate (2 developers): 5 weeks
Solo developer: ~10 weeks
```

---

## Critical vs Nice-to-Have

### Critical (must ship v1.0)
- Auth (phone + OTP) ✅
- Send/receive text messages ✅
- Voice messages (hold-to-send + playback) ✅
- Real-time delivery (Socket.IO) ✅
- Push notifications ✅
- End-to-end encryption ✅
- All 22 languages ✅
- Dark mode ✅
- Biometric lock ✅
- Avatar upload ✅
- Contact sync ✅
- Voice activation (app icon hold) ✅
- Custom voice bubble with waveform ✅
- Certificate pinning ✅

### High Priority (v1.1)
- Voice transcription (Whisper)
- Message triage / Smart inbox
- Video calls (WebRTC)
- Stories
- Smart content storage panel
- Emoji reactions on voice messages
- Glassmorphic UI

### Nice-to-Have (v2.0)
- Availability intelligence (calendar integration)
- Message forwarding
- Saved messages
- Custom themes / accent colors
- Avatar frame styles
- Group video calls (50 participants)
- GIF support
- Message scheduling

---

## Known Limitations & Risks

| Risk | Likelihood | Mitigation |
|------|-----------|-----------|
| WebRTC on iOS requires additional entitlement for VoIP | High | Apply for VoIP entitlement early |
| whisper.cpp model (~140MB) may fail App Review for size | Medium | Host model on CDN, download on first use |
| Socket.IO client for iOS (Starscream) needs custom framing | Medium | Already implemented in SocketManager.swift |
| Android certificate pinning blocks debug builds | Low | Pin disabled in debug buildType |
| Group E2E key distribution is complex | High | Ship DM encryption first, group in v1.1 |
| Certificate pins expire | Medium | Use 2-pin rotation strategy, pin expiry in 2027 |
| Voice activation requires Xcode 15+ for dynamic shortcuts | Low | Minimum Xcode 15 in CI |

---

*Generated: 2026-05-09 | Branch: wip/codex-before-limit | Backend: apps/api (NestJS) | Do not modify apps/web or apps/api*
