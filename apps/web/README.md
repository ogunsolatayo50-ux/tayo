# Babble Web

Next.js frontend for the Babble messaging application.

## Features

- 💬 Real-time messaging
- 🔐 End-to-end encryption
- 🎤 Voice messaging playback and transcript
- 🔍 Full-text conversation search
- 🎯 Smart message triage
- 👥 User presence and availability
- 📱 Responsive design (mobile, tablet, desktop)
- 🌙 Dark mode support
- 🌍 Multi-language support (22 languages)

## Tech Stack

- **Framework:** Next.js 14+
- **Language:** TypeScript 5+
- **Styling:** Tailwind CSS 3+
- **State:** Zustand
- **Forms:** React Hook Form + Zod
- **Real-time:** Socket.IO client
- **Encryption:** libsignal
- **Testing:** Vitest + Playwright

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
npm install
```

### Environment Variables

Create `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### Development

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

### Build

```bash
npm run build
```

### Production

```bash
npm run start
```

## Testing

```bash
npm test                 # Run tests
npm run test:watch     # Watch mode
```

### E2E Testing

```bash
npm run test:e2e       # Run Playwright tests
```

## Project Structure

```
src/
├── app/                # Next.js app directory
│   ├── layout.tsx      # Root layout
│   └── page.tsx        # Home page
├── features/           # Feature modules
│   ├── auth/           # Authentication
│   ├── chats/          # Chat list & detail
│   ├── messages/       # Messaging
│   ├── search/         # Search
│   ├── voice/          # Voice messaging
│   ├── presence/       # Presence indicators
│   └── settings/       # User settings
├── components/         # Reusable components
├── lib/                # Utilities & hooks
│   ├── api.ts          # API client
│   ├── socket.ts       # Socket.IO setup
│   ├── encryption/     # Encryption utilities
│   └── hooks/          # Custom hooks
├── stores/             # Zustand stores
├── styles/             # Global styles
└── globals.css         # Tailwind CSS
```

## Key Components

### ChatList
Lists user conversations with search and sorting

### ChatDetail
Shows messages in a conversation with typing indicators

### MessageInput
Input field with emoji picker, file upload, voice recording

### VoicePlayer
Plays voice messages with transcript and translation

### SearchBar
Full-text and semantic search across all conversations

## State Management

Using Zustand stores:

- `chatStore` - Chat list and current chat
- `messageStore` - Messages state
- `userStore` - Current user and contacts
- `presenceStore` - User presence states
- `uiStore` - UI state (modals, toasts, etc.)

## API Integration

All API calls go through `lib/api.ts` with:
- Automatic token refresh
- Error handling
- Request/response transformation
- Caching where appropriate

## Real-time Updates

Socket.IO connection with events:
- `message:new` - Incoming message
- `typing:start/stop` - Typing indicators
- `presence:updated` - User status change
- `reaction:added` - Message reaction

## Encryption

Client-side encryption using libsignal:
- Messages encrypted before sending
- Keys stored securely in browser
- No plaintext sent to server
- Decryption happens on message receipt

## Performance

- Image optimization with Next.js Image
- Code splitting per route
- Static generation where possible
- ISR for dynamic content
- Service Worker for offline support (future)

## Internationalization

22 languages supported via i18n:
- English, Spanish, French, German, Japanese, Chinese
- Hindi, Arabic, Hebrew, Russian, Portuguese, Italian
- Polish, Korean, Turkish, Vietnamese, Indonesian
- Dutch, Ukrainian, Yoruba, Swahili, Nigerian Pidgin

## Accessibility

- WCAG 2.1 Level AA compliance
- Semantic HTML
- ARIA labels and roles
- Keyboard navigation support
- Color contrast compliance

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Android)

## Deployment

### Vercel

```bash
vercel deploy
```

### Docker

```bash
docker build -t babble-web .
docker run -p 3000:3000 babble-web
```

### Docker Compose

```bash
docker-compose up web
```

## Environment Variables Reference

```
NEXT_PUBLIC_API_URL      # Backend API URL (public)
NEXT_PUBLIC_WS_URL       # WebSocket URL (public)
```

## Common Issues

### Port Already in Use

```bash
lsof -i :3000
kill -9 <PID>
```

### Build Errors

```bash
rm -rf .next node_modules
npm install
npm run build
```

## Performance Tips

1. Use `next/image` for images
2. Lazy load components with dynamic imports
3. Optimize bundle with code splitting
4. Cache API responses appropriately
5. Monitor with built-in analytics

## Contributing

1. Create feature branch
2. Follow ESLint rules
3. Add tests for new features
4. Update documentation

## License

UNLICENSED
