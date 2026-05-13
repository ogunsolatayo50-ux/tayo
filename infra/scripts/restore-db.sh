#!/usr/bin/env sh
# restore-db.sh
# Restores a pg_dump backup (plain or gzipped) into the babble database.
#
# Usage:
#   ./infra/scripts/restore-db.sh ./backups/babble_20260513_120000.sql.gz
#
# WARNING: This DROPS and RECREATES the target database.

set -e

BACKUP_FILE="${1}"
if [ -z "${BACKUP_FILE}" ]; then
    echo "Usage: $0 <backup_file.sql[.gz]>"
    exit 1
fi
if [ ! -f "${BACKUP_FILE}" ]; then
    echo "❌ File not found: ${BACKUP_FILE}"
    exit 1
fi

HOST="${DATABASE_HOST:-localhost}"
PORT="${DATABASE_PORT:-5434}"
USER="${DATABASE_USER:-postgres}"
PASS="${DATABASE_PASSWORD:-postgres}"
DB="${DATABASE_NAME:-babble}"

echo "⚠️  This will DROP and recreate database '${DB}' on ${HOST}:${PORT}."
printf "   Type 'yes' to continue: "
read -r CONFIRM
if [ "${CONFIRM}" != "yes" ]; then
    echo "Aborted."
    exit 0
fi

echo "🗑  Dropping database '${DB}'..."
PGPASSWORD="${PASS}" psql -h "${HOST}" -p "${PORT}" -U "${USER}" -d postgres \
    -c "DROP DATABASE IF EXISTS ${DB};" 2>&1

echo "🆕 Creating database '${DB}'..."
PGPASSWORD="${PASS}" psql -h "${HOST}" -p "${PORT}" -U "${USER}" -d postgres \
    -c "CREATE DATABASE ${DB};" 2>&1

echo "📥 Restoring from ${BACKUP_FILE}..."
case "${BACKUP_FILE}" in
    *.gz)
        gunzip -c "${BACKUP_FILE}" | PGPASSWORD="${PASS}" psql \
            -h "${HOST}" -p "${PORT}" -U "${USER}" -d "${DB}" --quiet
        ;;
    *.sql)
        PGPASSWORD="${PASS}" psql \
            -h "${HOST}" -p "${PORT}" -U "${USER}" -d "${DB}" \
            -f "${BACKUP_FILE}" --quiet
        ;;
    *)
        echo "❌ Unrecognised file extension. Expected .sql or .sql.gz"
        exit 1
        ;;
esac

echo "✅ Restore complete — '${DB}' is ready on ${HOST}:${PORT}"
echo "   Restart the API to verify migrations are in sync."
