# syntax=docker/dockerfile:1.4

# ================================================================
# Stage 1: Builder
# ================================================================
FROM node:20-alpine AS builder

WORKDIR /app

ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Copy root workspace manifest + web manifest
COPY package*.json ./
COPY apps/web/package*.json ./apps/web/
COPY packages/shared/package*.json ./packages/shared/

# Install all deps (legacy-peer-deps: Expo React 18 peer conflict)
RUN npm install --legacy-peer-deps

# Copy source
COPY apps/web ./apps/web
COPY packages/shared ./packages/shared

# Build Next.js (output: apps/web/.next)
WORKDIR /app/apps/web
RUN npm run build

# ================================================================
# Stage 2: Production runner
# ================================================================
FROM node:20-alpine AS runner

ENV NODE_ENV=production
WORKDIR /app

ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Copy workspace manifests for production install
COPY package*.json ./
COPY apps/web/package*.json ./apps/web/
COPY packages/shared/package*.json ./packages/shared/

# Install production deps only
RUN npm install --legacy-peer-deps --omit=dev

# Copy built Next.js output and public assets
COPY --from=builder /app/apps/web/.next ./apps/web/.next
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/next.config.js ./apps/web/next.config.js

# Copy shared package
COPY --from=builder /app/packages/shared ./packages/shared

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000', (r) => { process.exit(r.statusCode === 200 ? 0 : 1) })"

CMD ["node", "node_modules/.bin/next", "start", "--dir", "apps/web", "-p", "3000"]
