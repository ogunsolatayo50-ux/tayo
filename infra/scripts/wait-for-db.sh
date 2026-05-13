#!/usr/bin/env sh
# wait-for-db.sh
# Waits until the babble Postgres instance (host:5434) is accepting connections.
# Usage: ./infra/scripts/wait-for-db.sh [max_seconds]

MAX=${1:-60}
ELAPSED=0

HOST=${DATABASE_HOST:-localhost}
PORT=${DATABASE_PORT:-5434}
USER=${DATABASE_USER:-postgres}

echo "⏳ Waiting for Postgres at ${HOST}:${PORT} (max ${MAX}s)..."

until pg_isready -h "${HOST}" -p "${PORT}" -U "${USER}" -q 2>/dev/null; do
  if [ "$ELAPSED" -ge "$MAX" ]; then
    echo "❌ Postgres not ready after ${MAX}s — aborting"
    exit 1
  fi
  ELAPSED=$((ELAPSED + 2))
  sleep 2
done

echo "✅ Postgres ready (${ELAPSED}s elapsed)"
