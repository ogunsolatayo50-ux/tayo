# syntax=docker/dockerfile:1.4

# ================================================================
# Stage 1: Builder
# ================================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root workspace manifest + API manifest
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY packages/shared/package*.json ./packages/shared/

# Install all deps (legacy-peer-deps needed: Expo React 18 peer conflict)
RUN npm install --legacy-peer-deps

# Copy source
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared

# Compile TypeScript
WORKDIR /app/apps/api
RUN npm run build

# ================================================================
# Stage 2: Production runner
# ================================================================
FROM node:20-alpine AS runner

ENV NODE_ENV=production
WORKDIR /app

# Copy workspace manifests for production install
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY packages/shared/package*.json ./packages/shared/

# Install production deps only (npm 9+ flag; --only=production deprecated)
RUN npm install --legacy-peer-deps --omit=dev

# Copy compiled output
COPY --from=builder /app/apps/api/dist ./apps/api/dist

# Copy shared package source (needed for types at runtime if not compiled)
COPY --from=builder /app/packages/shared ./packages/shared

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1) })"

CMD ["node", "apps/api/dist/main.js"]
