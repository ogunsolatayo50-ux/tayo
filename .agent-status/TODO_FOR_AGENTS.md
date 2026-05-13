# Cross-Agent TODOs

Items discovered by AGENT_DEVOPS_INFRA that fall outside the infra domain.
Each entry is tagged with the responsible agent.

---

## AGENT_AUTH_BACKEND

### 1. Harden CORS (HIGH PRIORITY — security)

**File:** `apps/api/src/main.ts`  
**Current:**
```typescript
app.enableCors({
  origin: true,   // accepts ANY origin — dangerous in production
  credentials: true,
});
```
**Fix:** read `CORS_ORIGINS` from env (already set in docker-compose.yml + .env.example):
```typescript
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map(o => o.trim());

app.enableCors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) cb(null, true);
    else cb(new Error(`Origin ${origin} not allowed`));
  },
  credentials: true,
});
```
**Context:** `CORS_ORIGINS` env var is already wired in docker-compose.yml and
.env.example. nginx also restricts at the proxy layer, but defence-in-depth
requires the application to enforce it too.

---

### 2. Add Helmet for security headers at the application level

**File:** `apps/api/src/main.ts`  
nginx sets security headers at the proxy layer, but they won't be present when
the API is accessed directly (e.g. in development).

```bash
npm install @nestjs/helmet --workspace=apps/api
```
```typescript
import helmet from '@nestjs/helmet';
app.use(helmet());
```

---

### 3. Add `/metrics` endpoint for Prometheus scraping

**File:** `apps/api/src/` (new `metrics/` module)  
prometheus.yml scrapes `api:3001/metrics` — currently 404. Add `@nestjs/terminus`
or `prom-client` to expose Node.js process metrics + HTTP request duration.

```bash
npm install prom-client --workspace=apps/api
```

---

## AGENT_WEB_FRONTEND

### 1. Add `robots.txt` and `sitemap.xml`

Next.js 14 supports these via `src/app/robots.ts` and `src/app/sitemap.ts`.
No changes needed on the infra side.

### 2. Configure Next.js image domains

When avatar URLs from MinIO are used in `<Image>` components, add the MinIO
host to `next.config.js` `images.domains` or `images.remotePatterns`.
This is a `apps/web/` change — AGENT_WEB_FRONTEND's domain.

---

## AGENT_TESTING

### 1. Smoke tests need `pg_isready` available in CI

The `smoke-check.sh` script calls `pg_isready` — ensure the CI runner has
postgresql-client installed, or replace with a Node-based check.

### 2. Add load tests

`infra/scripts/` has a placeholder for load tests. Consider k6:
```bash
# Install k6, then:
k6 run infra/load-tests/smoke.js
```
Files would live in `infra/load-tests/` (AGENT_DEVOPS_INFRA domain).

---

*Last updated by AGENT_DEVOPS_INFRA — Stage 4*
