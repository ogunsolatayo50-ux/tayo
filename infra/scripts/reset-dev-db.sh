#!/usr/bin/env sh
# reset-dev-db.sh
# Wipes and recreates the babble dev database.
# WARNING: destroys all local data — dev only!
#
# Usage:
#   ./infra/scripts/reset-dev-db.sh

set -e

HOST=${DATABASE_HOST:-localhost}
PORT=${DATABASE_PORT:-5434}
USER=${DATABASE_USER:-postgres}
DB=${DATABASE_NAME:-babble}

echo "🗑  Dropping database '${DB}' on ${HOST}:${PORT}..."
PGPASSWORD="${DATABASE_PASSWORD:-postgres}" psql \
  -h "${HOST}" -p "${PORT}" -U "${USER}" -d postgres \
  -c "DROP DATABASE IF EXISTS ${DB};" 2>&1

echo "🆕 Creating database '${DB}'..."
PGPASSWORD="${DATABASE_PASSWORD:-postgres}" psql \
  -h "${HOST}" -p "${PORT}" -U "${USER}" -d postgres \
  -c "CREATE DATABASE ${DB};" 2>&1

echo "✅ Database '${DB}' reset complete."
echo "   Next: start the API (node apps/api/dist/main.js) to run migrations."
