# Babble Setup Guide

## Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- Git

## Local Development Setup

### 1. Clone the Repository

```bash
git clone <repo-url>
cd babble
```

### 2. Environment Setup

Copy the example environment file and configure:

```bash
cp .env.example .env
```

Edit `.env` with your configuration (API keys, database credentials, etc.)

### 3. Install Dependencies

```bash
npm install
```

This will install dependencies for all workspaces using Lerna.

### 4. Start Docker Services

```bash
docker-compose up -d
```

This starts:
- PostgreSQL (port 5432)
- Redis (port 6379)
- Elasticsearch (port 9200)
- MinIO (port 9000, console at 9001)
- Prometheus (port 9090)
- Grafana (port 3000)

### 5. Run Database Migrations

```bash
npm run db:migrate
```

### 6. Start Development Servers

**Terminal 1 - API Server:**
```bash
npm run dev:api
```

**Terminal 2 - Web App:**
```bash
npm run dev:web
```

**Terminal 3 - Mobile App (Expo):**
```bash
npm run dev:mobile
```

## Docker Compose Services

### Accessing Services Locally

- **API:** http://localhost:3001
- **Web App:** http://localhost:3000
- **MinIO Console:** http://localhost:9001
- **Prometheus:** http://localhost:9090
- **Grafana:** http://localhost:3000 (default: admin/admin)

### Default Credentials

- **MinIO:** minioadmin / minioadmin
- **Grafana:** admin / admin (or check .env)
- **PostgreSQL:** postgres / postgres

## Project Structure

```
babble/
├── apps/
│   ├── api/              # NestJS backend
│   ├── web/              # Next.js frontend
│   └── mobile/           # React Native (Expo)
├── packages/
│   └── shared/           # Shared types & utilities
├── .github/
│   └── workflows/        # CI/CD pipelines
├── docker-compose.yml    # Docker services
├── package.json          # Root workspace config
└── MASTER_PLAN.md        # Complete implementation guide
```

## Available Commands

### Root Level

```bash
npm run dev              # Start all services with Docker Compose
npm run dev:down        # Stop Docker services
npm run build           # Build all packages
npm test                # Run tests across all packages
npm run lint            # Lint all packages
npm run format          # Format code
```

### API Development

```bash
cd apps/api
npm run dev             # Start dev server with hot reload
npm run build           # Build for production
npm test                # Run tests
npm run typeorm         # Run TypeORM CLI
```

### Web Development

```bash
cd apps/web
npm run dev             # Start Next.js dev server
npm run build           # Build for production
npm run start           # Start production server
npm run test            # Run tests
```

### Mobile Development

```bash
cd apps/mobile
npm run start           # Start Expo CLI
npm run ios             # Run on iOS simulator
npm run android         # Run on Android emulator
npm run web             # Run in browser
```

## Database Setup

### Initial Schema

The database is initialized from `init-db.sql` when the container first starts.

### Migrations

To create a new migration:

```bash
cd apps/api
npm run typeorm migration:create -- -n <MigrationName>
npm run typeorm migration:run
```

## Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
npm run test:integration
```

### E2E Tests

```bash
npm run test:e2e
```

### Load Testing

```bash
npm run test:load
```

## Debugging

### API Debugging

Set breakpoints in VSCode and use:

```bash
npm run dev:debug
```

### Database Debugging

Access PostgreSQL directly:

```bash
docker-compose exec postgres psql -U postgres -d babble
```

### Redis Debugging

```bash
docker-compose exec redis redis-cli
```

## Stopping Services

```bash
docker-compose down          # Stop services
docker-compose down -v       # Stop and remove volumes
```

## Common Issues

### Port Already in Use

If ports are already in use, either:
1. Stop other services using those ports
2. Update `docker-compose.yml` port mappings

### Database Connection Error

Ensure PostgreSQL is running and healthy:

```bash
docker-compose ps postgres
```

### Redis Connection Error

Check Redis connectivity:

```bash
docker-compose exec redis redis-cli ping
```

## Next Steps

1. Read [MASTER_PLAN.md](./MASTER_PLAN.md) for the complete implementation guide
2. Start with Phase 0 tasks
3. Check out the development guidelines in each app's README

## Support

For issues or questions, refer to the MASTER_PLAN.md or create an issue in the repository.
