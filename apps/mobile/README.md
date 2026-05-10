# Babble Mobile

React Native mobile app for Babble using Expo.

## Features

- 💬 Real-time messaging
- 🔐 End-to-end encryption
- 🎤 Voice messaging with transcription
- 📞 Call integration (future)
- 🔍 Message search
- 👥 Contact management
- 🌙 Dark mode
- 🌍 22 language support
- 📱 iOS and Android support

## Tech Stack

- **Framework:** React Native with Expo
- **Language:** TypeScript 5+
- **Navigation:** React Navigation
- **State:** Zustand
- **Real-time:** Socket.IO
- **Encryption:** libsignal
- **Testing:** Jest + React Native Testing Library

## Prerequisites

- Node.js 18+
- Expo CLI: `npm install -g expo-cli`
- iOS: Xcode 15+ (Mac only)
- Android: Android Studio

## Getting Started

### Installation

```bash
npm install
```

### Environment Variables

Create `.env`:

```bash
REACT_APP_API_URL=http://localhost:3001
```

### Development

Start the Expo development server:

```bash
npm run start
```

### Run on iOS

```bash
npm run ios
# Requires macOS with Xcode
```

### Run on Android

```bash
npm run android
# Requires Android Studio and emulator/device
```

### Run on Web

```bash
npm run web
```

## Project Structure

```
src/
├── navigation/         # Navigation stack setup
│   ├── RootNavigator.tsx
│   ├── AuthNavigator.tsx
│   └── AppNavigator.tsx
├── features/           # Feature modules
│   ├── auth/           # Authentication screens
│   ├── chats/          # Chat list & detail
│   ├── messages/       # Messaging screens
│   ├── contacts/       # Contact list
│   ├── search/         # Search screen
│   ├── settings/       # Settings
│   └── profile/        # User profile
├── components/         # Reusable components
├── lib/                # Utilities
│   ├── api.ts          # API client
│   ├── socket.ts       # Socket.IO setup
│   ├── encryption/     # Encryption
│   └── hooks/          # Custom hooks
├── stores/             # Zustand stores
└── App.tsx             # App entry point
```

## Key Screens

### AuthStack
- LoginScreen - Phone number entry
- OTPScreen - OTP verification

### AppStack
- ChatsScreen - List of conversations
- ChatDetailScreen - Single conversation
- ContactsScreen - Contact list
- SearchScreen - Search conversations
- SettingsScreen - App settings
- ProfileScreen - User profile

## State Management

Zustand stores:
- `authStore` - Authentication state
- `chatStore` - Chats and messages
- `userStore` - Current user
- `presenceStore` - User presence
- `uiStore` - UI state

## Navigation

Using React Navigation with stack and bottom tab navigators:
- Auth stack (before login)
- Main stack (after login)
  - Chats (tab)
  - Contacts (tab)
  - Search (modal)
  - Settings (modal)

## Native Modules

### iOS
- Keychain for secure key storage
- AVFoundation for voice recording
- Photos for media access

### Android
- KeyStore for secure key storage
- MediaRecorder for voice recording
- MediaStore for media access

## Permissions

### iOS
- Camera
- Microphone
- Photos/Media
- Contacts

### Android
- RECORD_AUDIO
- READ_CONTACTS
- ACCESS_FINE_LOCATION (optional)
- CAMERA (future)

Request permissions in-app as needed.

## API Integration

API calls through `lib/api.ts`:
- Automatic token management
- Error handling
- Request/response transformation
- Offline caching (future)

## Real-time Communication

Socket.IO for real-time events:
- Message delivery
- Typing indicators
- Presence updates
- Message reactions

## Push Notifications

Using Expo Notifications:
- Message notifications
- Call notifications
- Status updates

Configure with Firebase Cloud Messaging (Android) and APNs (iOS)

## Testing

```bash
npm test                # Run Jest tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

## Building for Production

### iOS

```bash
eas build --platform ios
# Then submit to App Store via eas submit
```

### Android

```bash
eas build --platform android
# Then submit to Google Play via eas submit
```

### Using EAS

Configure `eas.json` for builds and submissions:

```bash
eas init
eas build
eas submit
```

## Performance Optimization

- Use FlatList/SectionList for lists
- Memoize components with React.memo
- Lazy load screens
- Optimize image sizes
- Use react-native-fast-image for caching

## Debugging

### Expo DevTools
Press `d` in terminal to open debugging options

### React Native Debugger
```bash
npm install -g react-native-debugger
```

### Network Inspection
Use Flipper for network debugging

## Troubleshooting

### Build Issues

```bash
npm install -g expo-cli@latest
expo prebuild --clean
```

### Dependency Issues

```bash
rm -rf node_modules
npm install
npm run pods # iOS only
```

### Metro Bundler Issues

```bash
npm start -- --reset-cache
```

## Deployment

### App Store (iOS)
1. Register Bundle ID
2. Create provisioning profiles
3. Build signed archive
4. Submit via Xcode or Transporter

### Google Play (Android)
1. Register Bundle ID
2. Generate keystore
3. Build signed APK/AAB
4. Upload to Google Play Console

## Environment Variables Reference

```
REACT_APP_API_URL      # Backend API URL
REACT_APP_WS_URL       # WebSocket URL (optional, defaults to API_URL)
```

## Contributing

1. Create feature branch
2. Follow ESLint rules
3. Test on both platforms
4. Update documentation

## License

UNLICENSED
