#!/usr/bin/env sh
# smoke-check.sh
# Runs both API smoke tests in sequence and exits non-zero if either fails.
#
# Prerequisites: API must be running on localhost:3001.
# Usage: ./infra/scripts/smoke-check.sh

set -e

echo "══════════════════════════════════════════════"
echo "  Babble Smoke Tests"
echo "══════════════════════════════════════════════"

# Quick connectivity check first
echo ""
echo "▶ Health check..."
STATUS=$(curl -sf http://localhost:3001/health 2>/dev/null || echo "FAIL")
if [ "$STATUS" != '{"status":"ok"}' ]; then
  echo "❌ API health check failed (got: ${STATUS})"
  echo "   Make sure the API is running: node apps/api/dist/main.js"
  exit 1
fi
echo "  ✅ API healthy"

echo ""
echo "▶ REST smoke test (smoke.ps1)..."
if command -v pwsh >/dev/null 2>&1; then
  pwsh -File apps/api/test/smoke.ps1
elif command -v powershell >/dev/null 2>&1; then
  powershell -File apps/api/test/smoke.ps1
else
  echo "  ⚠️  PowerShell not available — skipping smoke.ps1 (run it on Windows)"
fi

echo ""
echo "▶ Full e2e smoke test (full-smoke.js)..."
node apps/api/test/full-smoke.js

echo ""
echo "══════════════════════════════════════════════"
echo "  ✅ ALL SMOKE TESTS PASSED"
echo "══════════════════════════════════════════════"
