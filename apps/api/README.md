# Babble API

NestJS backend for the Babble messaging application.

## Features

- 🔐 End-to-end encryption (Signal Protocol)
- 🗣️ Voice messaging with transcription
- 🔍 Full-text search with Elasticsearch
- 💬 Real-time messaging with Socket.IO
- 🎯 Intelligent message triage
- 👥 User presence and availability
- 📁 File storage with MinIO
- 🔔 Notifications system

## Tech Stack

- **Framework:** NestJS 10+
- **Language:** TypeScript 5+
- **Database:** PostgreSQL 15+
- **Cache:** Redis 7+
- **Search:** Elasticsearch 8+
- **Real-time:** Socket.IO
- **Encryption:** libsignal
- **Storage:** MinIO

## Getting Started

### Prerequisites

- Node.js 18+
- Docker and Docker Compose

### Installation

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp ../.env.example ../.env
```

### Development

Start the API in development mode with hot reload:

```bash
npm run dev
```

The API will be available at `http://localhost:3001`

### Build

```bash
npm run build
```

### Production

```bash
npm run start:prod
```

## Testing

```bash
npm test                 # Run all tests
npm run test:watch     # Watch mode
npm run test:cov       # Coverage report
npm run test:e2e       # End-to-end tests
```

## Database

### Migrations

```bash
npm run typeorm migration:create -- -n CreateUsersTable
npm run typeorm migration:run
npm run typeorm migration:revert
```

### Seeds

```bash
npm run seed
```

## Project Structure

```
src/
├── modules/
│   ├── auth/           # Authentication
│   ├── users/          # User management
│   ├── chats/          # Chat management
│   ├── messages/       # Messaging
│   ├── encryption/     # E2EE encryption
│   ├── voice/          # Voice messaging
│   ├── search/         # Search functionality
│   ├── presence/       # User presence
│   └── files/          # File management
├── config/             # Configuration
├── guards/             # Auth guards
├── filters/            # Exception filters
├── interceptors/       # Custom interceptors
├── decorators/         # Custom decorators
├── app.controller.ts   # Main controller
├── app.service.ts      # Main service
├── app.module.ts       # Main module
└── main.ts             # Entry point
```

## API Endpoints

### Authentication

- `POST /auth/send-otp` - Send OTP via SMS
- `POST /auth/verify-otp` - Verify OTP and login
- `POST /auth/refresh` - Refresh JWT token

### Users

- `GET /users/:id` - Get user profile
- `PUT /users/:id` - Update profile
- `GET /users/contacts` - Get contact list
- `PUT /users/:id/presence` - Update presence status

### Chats

- `GET /chats` - List user chats
- `POST /chats` - Create new chat
- `GET /chats/:id` - Get chat details
- `PUT /chats/:id` - Update chat
- `DELETE /chats/:id` - Delete chat

### Messages

- `GET /chats/:chatId/messages` - Get messages
- `POST /messages` - Send message
- `DELETE /messages/:id` - Delete message
- `POST /messages/:id/reactions` - Add reaction

### Search

- `GET /search/messages` - Search messages
- `GET /search/chats` - Search chats

### Voice

- `POST /voice/upload` - Upload voice message
- `GET /voice/:id/transcript` - Get transcript

## WebSocket Events

### Client → Server

- `chat:join` - Join chat room
- `chat:leave` - Leave chat room
- `message:send` - Send message
- `typing:start` - User started typing
- `typing:stop` - User stopped typing
- `reaction:add` - Add message reaction

### Server → Client

- `message:new` - New message received
- `message:updated` - Message edited
- `message:deleted` - Message deleted
- `typing:start` - User typing indicator
- `typing:stop` - User stopped typing
- `presence:updated` - User presence changed
- `reaction:added` - Reaction added to message

## Performance

### Targets

- Message delivery: < 500ms (p95)
- Search latency: < 200ms for 1M messages
- API response: < 100ms (p95)
- Uptime: 99.9%

### Optimization

- Database indexing on frequently queried columns
- Redis caching for session and presence data
- Message queue (Bull) for async jobs
- Elasticsearch for efficient searching
- Database partitioning for large tables

## Security

- JWT-based authentication
- Rate limiting on sensitive endpoints
- CORS configuration
- Request validation with Zod
- Encrypted password storage (bcrypt)
- SQL injection prevention via ORM
- XSS protection headers

## Deployment

### Docker

```bash
docker build -t babble-api .
docker run -p 3001:3001 babble-api
```

### Docker Compose

```bash
docker-compose up api
```

## Monitoring

- Prometheus metrics at `/metrics`
- Grafana dashboards for visualization
- Winston logging
- Sentry error tracking

## Contributing

1. Create feature branch: `git checkout -b feature/name`
2. Commit changes: `git commit -am 'Add feature'`
3. Push to branch: `git push origin feature/name`
4. Create Pull Request

## License

UNLICENSED
