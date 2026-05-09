# Babble Deployment Guide

## Architecture

```
Internet → nginx (port 80/443) → NestJS API (port 4000)
                               → Next.js Web (port 3000)
Mobile Apps → NestJS API (direct HTTPS)
NestJS API → PostgreSQL (Docker)
NestJS API → Redis (optional, for rate limiting)
```

---

## Prerequisites

- **Docker & Docker Compose** (for PostgreSQL)
- **Node.js 22+** on the server
- **Nginx** (included in `nginx.conf`)
- **SSL certificate** (Let's Encrypt / Certbot recommended)

---

## 1. Environment Variables

### API (`apps/api/.env`)

```env
# Required
DATABASE_URL=postgresql://babble:password@localhost:5432/babble
JWT_SECRET=<64+ random chars — use openssl rand -base64 48>
ENCRYPTION_MASTER_KEY=<32+ random chars — use openssl rand -base64 32>

# Optional
PORT=4000
CORS_ORIGINS=https://babble.app,https://app.babble.app
REDIS_HOST=localhost
REDIS_PORT=6379

# Push notifications
VAPID_PUBLIC_KEY=<your-vapid-public-key>
VAPID_PRIVATE_KEY=<your-vapid-private-key>
VAPID_SUBJECT=mailto:admin@babble.app

# AI Avatar (optional)
OPENAI_API_KEY=<your-openai-key>
REPLICATE_API_TOKEN=<your-replicate-token>

# Upload limits
MAX_UPLOAD_SIZE_MB=50
MAX_IMAGE_DIMENSION=2048
```

### Web (`apps/web/.env.local`)

```env
NEXT_PUBLIC_API_BASE_URL=https://api.babble.app
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<your-vapid-public-key>
```

### Mobile (`apps/mobile/.env`)

```env
EXPO_PUBLIC_API_BASE_URL=https://api.babble.app
```

---

## 2. Database Setup

```bash
# Start PostgreSQL
docker compose up -d postgres

# Run migrations
cd apps/api
npx prisma migrate deploy
npx prisma generate
```

---

## 3. Build & Start

```bash
# API
cd apps/api
npm install
npm run build
node dist/main.js

# Web
cd apps/web
npm install
npm run build
npm start   # or use pm2 / systemd
```

### Using PM2

```bash
npm install -g pm2

pm2 start "node apps/api/dist/main.js" --name babble-api
pm2 start "cd apps/web && npm start" --name babble-web
pm2 save
pm2 startup
```

---

## 4. Nginx Configuration

Use the provided `nginx.conf` at the repository root.

Key configuration points:
- Proxy `api.babble.app` → `localhost:4000`
- Proxy `app.babble.app` → `localhost:3000`
- WebSocket upgrade headers for Socket.IO
- SSL termination via Let's Encrypt

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d babble.app -d app.babble.app -d api.babble.app

# Test nginx config
sudo nginx -t
sudo systemctl reload nginx
```

---

## 5. Mobile App Build

### iOS (requires macOS + Xcode)

```bash
cd apps/mobile
npm install
npx expo prebuild --platform ios
npx eas build --platform ios
# Or for local build:
cd ios && pod install && npx react-native run-ios
```

### Android

```bash
cd apps/mobile
npm install
npx expo prebuild --platform android
npx eas build --platform android
# Or for local build:
npx react-native run-android
```

### App Store / Play Store

1. Create EAS account: `npx eas login`
2. Configure `eas.json` with your credentials
3. Submit: `npx eas submit --platform ios` / `npx eas submit --platform android`

---

## 6. Health Checks

```bash
# API health
curl https://api.babble.app/health

# Database connectivity
cd apps/api && npx prisma db execute --stdin <<< "SELECT 1;"
```

---

## 7. Monitoring

- **Logs:** PM2 logs via `pm2 logs`
- **Audit logs:** Query `AuditLog` table in PostgreSQL
- **Errors:** Consider Sentry (`@sentry/nestjs`, `@sentry/nextjs`)
- **Uptime:** UptimeRobot or Better Uptime for the health endpoint

---

## 8. Backup Strategy

```bash
# Daily PostgreSQL backup
pg_dump $DATABASE_URL | gzip > backup-$(date +%Y%m%d).sql.gz

# Uploads backup
rsync -av apps/api/uploads/ backups/uploads/
```

---

## 9. Cross-Platform Test Matrix

| Feature | Web | iOS | Android |
|---------|-----|-----|---------|
| Phone signup / OTP | ✅ | ✅ | ✅ |
| Password login | ✅ | ✅ | ✅ |
| Biometric login | N/A | ✅ | ✅ |
| Direct chat | ✅ | ✅ | ✅ |
| Group chat | ✅ | ✅ | ✅ |
| Voice messages (hold-to-record) | ✅ | ✅ | ✅ |
| Voice player | ✅ | ✅ | ✅ |
| Image / video share | ✅ | ✅ | ✅ |
| Video conference | ✅ | ✅ | ✅ |
| Screen share (conference) | ✅ | ⚠️ | ✅ |
| Stories create / view | ✅ | ✅ | ✅ |
| Contacts sync | ✅ | ✅ | ✅ |
| Push notifications | ✅ (SW) | ✅ | ✅ |
| 22 languages | ✅ | ✅ | ✅ |
| RTL (Arabic, Hebrew) | ✅ | ✅ | ✅ |
| App icon hold → voice | N/A | ✅ | ✅ |
| Chat background | ✅ | N/A | N/A |
| AI Avatar Studio | ✅ | N/A | N/A |
| Dark mode | ✅ | ✅ | ✅ |

> ⚠️ iOS screen share in conference requires Broadcast Extension (ReplayKit) — planned.

---

## 10. Performance Targets

| Metric | Target |
|--------|--------|
| API response (p95) | < 200ms |
| Message delivery (Socket.IO) | < 100ms |
| Web LCP | < 2.5s |
| Web TTI | < 3.5s |
| Mobile app launch (cold) | < 2s |
| OTP delivery | < 30s |
