#!/usr/bin/env sh
# backup-db.sh
# Creates a compressed pg_dump of the babble database.
# Works against either the Docker container or a remote host.
#
# Usage:
#   ./infra/scripts/backup-db.sh                  # defaults from .env
#   ./infra/scripts/backup-db.sh /path/to/backups # custom output dir
#   DATABASE_HOST=prod.example.com ./infra/scripts/backup-db.sh

set -e

# ── Config (read from env or use defaults) ────────────────────────────────────
HOST="${DATABASE_HOST:-localhost}"
PORT="${DATABASE_PORT:-5434}"
USER="${DATABASE_USER:-postgres}"
PASS="${DATABASE_PASSWORD:-postgres}"
DB="${DATABASE_NAME:-babble}"

BACKUP_DIR="${1:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
FILENAME="${DB}_${TIMESTAMP}.sql.gz"
DEST="${BACKUP_DIR}/${FILENAME}"

# ── Run ───────────────────────────────────────────────────────────────────────
mkdir -p "${BACKUP_DIR}"

echo "📦 Backing up '${DB}' from ${HOST}:${PORT}..."

PGPASSWORD="${PASS}" pg_dump \
    -h "${HOST}" \
    -p "${PORT}" \
    -U "${USER}" \
    -d "${DB}" \
    --no-password \
    --format=plain \
    --no-owner \
    --no-privileges \
  | gzip > "${DEST}"

SIZE=$(du -sh "${DEST}" | cut -f1)
echo "✅ Backup complete: ${DEST} (${SIZE})"

# ── Retention: keep last 7 daily backups ─────────────────────────────────────
if [ -d "${BACKUP_DIR}" ]; then
    ls -t "${BACKUP_DIR}/${DB}_"*.sql.gz 2>/dev/null | tail -n +8 | xargs rm -f 2>/dev/null || true
    REMAINING=$(ls "${BACKUP_DIR}/${DB}_"*.sql.gz 2>/dev/null | wc -l | tr -d ' ')
    echo "   Backups retained: ${REMAINING}"
fi
