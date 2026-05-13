# Babble Infrastructure

Owned by **AGENT_DEVOPS_INFRA**. No other agent may edit files under `/infra/`.

## Structure

```
infra/
├── README.md          ← this file
├── scripts/           ← shell helpers for local dev and CI
│   ├── wait-for-db.sh     health-wait before running migrations
│   ├── reset-dev-db.sh    wipe + recreate the babble dev database
│   └── smoke-check.sh     run both smoke tests in sequence
└── monitoring/        ← Prometheus / Grafana configs
    └── prometheus.yml ← already at root; symlinked from here
```

## Quick Start

```bash
# 1. Start infra services (postgres on 5434, redis 6379, elasticsearch 9200)
docker-compose up -d postgres redis elasticsearch

# 2. Wait for postgres to be ready, then run API
./infra/scripts/wait-for-db.sh && node apps/api/dist/main.js

# 3. Smoke-test everything
./infra/scripts/smoke-check.sh
```

## Port Map

| Service       | Host port | Container port | Notes                          |
|---------------|-----------|----------------|--------------------------------|
| PostgreSQL 15 | **5434**  | 5432           | 5432 = native pg; 5433 = tared |
| Redis 7       | 6379      | 6379           |                                |
| Elasticsearch | 9200      | 9200           |                                |
| Babble API    | 3001      | 3001           | Node process, not containerised in dev |
| Babble Web    | 3000      | 3000           | Next.js dev or prod build      |

## Docker image tags

| Image        | Tag      | Builds from          |
|--------------|----------|----------------------|
| babble-api   | local    | apps/api/Dockerfile  |
| babble-web   | local    | apps/web/Dockerfile  |
