# 🚀 Babble - Secure Messaging App

> A WhatsApp/Telegram competitor with E2EE, voice messaging, intelligent search, and message triage.

![Version](https://img.shields.io/badge/version-0.0.1-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green.svg)
![License](https://img.shields.io/badge/license-UNLICENSED-red.svg)

## 🌟 Features

### Core Messaging
- 💬 Real-time 1:1 and group messaging
- 🔐 End-to-end encryption (Signal Protocol)
- 🗣️ Voice messaging with auto-transcription
- 🎤 22-language transcription support
- 🌐 Multi-language UI (22 languages)

### Advanced Features
- 🔍 **Unified Search** - Full-text + semantic search across all conversations
- 🎯 **Smart Triage** - Auto-categorize messages (Urgent/Action/FYI/Discussion/Decision)
- 👥 **Presence Intelligence** - Deep availability awareness + response analytics
- 💾 **Smart Storage** - Auto-organized files by type + date, fully searchable
- 📱 **Contact Sync** - Phone contact integration + smart invitations

### UI/UX
- 🎨 Beautiful glassmorphic design
- 🌙 Dark mode support
- 📱 Fully responsive (mobile, tablet, desktop)
- ⚡ Fast and smooth interactions

## 📋 Project Structure

```
babble/
├── apps/
│   ├── api/              # NestJS backend (REST + WebSocket)
│   ├── web/              # Next.js web frontend
│   └── mobile/           # React Native Expo mobile app
├── packages/
│   └── shared/           # Shared types and utilities
├── .github/
│   └── workflows/        # CI/CD pipelines
├── docker-compose.yml    # Docker services orchestration
├── MASTER_PLAN.md        # Complete 24-month implementation plan
├── SETUP.md              # Setup and development guide
└── package.json          # Root workspace configuration
```

## 🛠️ Tech Stack

### Backend
- **Runtime:** Node.js 20+
- **Framework:** NestJS 11+
- **Language:** TypeScript 5+
- **Database:** PostgreSQL 15+
- **Cache:** Redis 7+
- **Search:** Elasticsearch 8+
- **Storage:** MinIO (S3-compatible)
- **Real-time:** Socket.IO
- **Encryption:** libsignal (Signal Protocol)
- **Message Queue:** Bull/Redis Streams

### Frontend Web
- **Framework:** Next.js 14+
- **UI Library:** React 19
- **Styling:** Tailwind CSS 3+
- **State:** Zustand
- **Forms:** React Hook Form + Zod
- **Real-time:** Socket.IO client
- **Testing:** Vitest + Playwright

### Mobile
- **Framework:** React Native with Expo
- **Language:** TypeScript 5+
- **Navigation:** React Navigation
- **State:** Zustand
- **Testing:** Jest + React Native Testing Library

### DevOps
- **Containerization:** Docker + Docker Compose
- **Orchestration:** Kubernetes (production)
- **CI/CD:** GitHub Actions
- **Monitoring:** Prometheus + Grafana
- **Logging:** Winston
- **Error Tracking:** Sentry

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 18+ ([download](https://nodejs.org/))
- Docker and Docker Compose ([download](https://www.docker.com/products/docker-desktop))
- Git

### 2. Clone Repository
```bash
git clone <repo-url>
cd babble
```

### 3. Setup Environment
```bash
cp .env.example .env
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Start Services
```bash
docker-compose up -d
```

### 6. Run Development Servers

**Terminal 1 - Backend API:**
```bash
cd apps/api
npm run dev
```

**Terminal 2 - Web Frontend:**
```bash
cd apps/web
npm run dev
```

**Terminal 3 - Mobile App:**
```bash
cd apps/mobile
npm run start
```

Visit:
- **API:** http://localhost:3001
- **Web:** http://localhost:3000
- **Expo:** Scan QR code from terminal

## 📚 Documentation

- **[Setup Guide](./SETUP.md)** - Detailed setup and development instructions
- **[Master Plan](./MASTER_PLAN.md)** - Complete 24-month implementation roadmap
- **[API README](./apps/api/README.md)** - Backend documentation
- **[Web README](./apps/web/README.md)** - Frontend documentation
- **[Mobile README](./apps/mobile/README.md)** - Mobile app documentation

## 🔐 Security

- ✅ End-to-end encryption by default
- ✅ Server cannot decrypt messages
- ✅ Keys stored securely on device
- ✅ JWT-based authentication
- ✅ Rate limiting on sensitive endpoints
- ✅ SQL injection prevention via ORM
- ✅ XSS protection with Content Security Policy
- ✅ HTTPS/TLS in production

## 📈 Performance Targets

| Metric | Target | Current |
|--------|--------|---------|
| Message Delivery | < 500ms (p95) | In progress |
| Search Latency | < 200ms for 1M messages | In progress |
| API Response | < 100ms (p95) | In progress |
| Uptime | 99.9% | Development |
| Crash Rate | < 0.5% | Development |

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov

# E2E tests
npm run test:e2e

# Load testing
npm run test:load
```

## 🏗️ Project Phases

This project is structured in 11 phases over 24 months:

1. **Phase 0** (Weeks 1-2): Project initiation
2. **Phase 1** (Weeks 3-8): E2EE security foundation ⚠️ CRITICAL
3. **Phase 2** (Weeks 9-16): Authentication & users
4. **Phase 3** (Weeks 17-26): Core messaging
5. **Phase 4** (Weeks 27-36): Voice messaging
6. **Phase 5** (Weeks 37-48): Innovation features
7. **Phase 6** (Weeks 49-52): AI avatar transformation
8. **Phase 7** (Weeks 53-60): UI/UX polish
9. **Phase 8** (Weeks 61-72): Scalability
10. **Phase 9** (Weeks 65-72): Testing & QA
11. **Phase 10-11** (Weeks 73-96): Launch & growth

See [MASTER_PLAN.md](./MASTER_PLAN.md) for detailed phase breakdown.

## 📊 Monitoring & Analytics

- **Prometheus:** http://localhost:9090 (metrics)
- **Grafana:** http://localhost:3000 (dashboards)
- **MinIO Console:** http://localhost:9001 (storage)

## 🤝 Contributing

1. Create feature branch: `git checkout -b feature/my-feature`
2. Commit changes: `git commit -am 'Add my feature'`
3. Push to branch: `git push origin feature/my-feature`
4. Open Pull Request

### Code Standards

- Use TypeScript in strict mode
- Follow ESLint rules
- Write tests for new features
- Update documentation

## 📝 Commit Messages

Format: `<type>(<scope>): <subject>`

Examples:
- `feat(auth): add OTP verification`
- `fix(messages): handle offline scenario`
- `docs: update setup guide`
- `refactor(api): improve error handling`

## 🐛 Known Issues

- Mobile app is work in progress
- Some AI features not implemented yet
- iOS build requires macOS

See [Issues](https://github.com/yourrepo/issues) for full list.

## 🗺️ Roadmap

- [x] Project structure
- [x] Docker setup
- [ ] Phase 0 completion
- [ ] Phase 1 E2EE implementation
- [ ] Phase 2 Authentication
- [ ] Phase 3 Core messaging
- [ ] ... (see MASTER_PLAN.md)

## 📞 Support

For questions or issues:
1. Check the [MASTER_PLAN.md](./MASTER_PLAN.md)
2. Read relevant app README
3. Check [open issues](./issues)
4. Create new issue with details

## 📄 License

UNLICENSED - Proprietary

## 👥 Team

This project is being developed as a comprehensive full-stack application.

**Est. Team Size:** 10-13 people  
**Est. Duration:** 18-24 months  
**Est. Scale:** 1B+ concurrent users

## 🎯 Success Criteria

### Technical
- Message delivery < 500ms (p95)
- Search latency < 200ms for 1M messages
- 1M concurrent users supported
- 99.9% uptime

### User
- 1M DAU by Month 12
- 4.5+ app store rating
- < 0.5% crash rate
- 30% day-30 retention

### Business
- Self-sustaining monetization
- Profitable operation
- Creator monetization platform

---

**Status:** 🟠 In Active Development

Built with ❤️ using open-source technologies
