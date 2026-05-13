#!/usr/bin/env sh
# setup-hooks.sh
# Installs git pre-commit and commit-msg hooks for local quality gates.
# Run once after cloning: ./infra/scripts/setup-hooks.sh

set -e

HOOKS_DIR=".git/hooks"

echo "Installing git hooks..."

# ── pre-commit ────────────────────────────────────────────────────────────────
cat > "${HOOKS_DIR}/pre-commit" <<'HOOK'
#!/usr/bin/env sh
# pre-commit: runs lightweight checks before every commit.
set -e

echo "🔍 Running pre-commit checks..."

# 1. Block commits to tared/** from babble agents
STAGED=$(git diff --cached --name-only)
TARED_FILES=$(echo "$STAGED" | grep "^tared/" || true)
if [ -n "$TARED_FILES" ]; then
  echo ""
  echo "❌ BLOCKED: You are attempting to commit to the tared/ project."
  echo "   Babble agents must never modify tared/."
  echo "   Files:"
  echo "$TARED_FILES" | sed 's/^/   /'
  echo ""
  exit 1
fi

# 2. Block .env files being accidentally staged
ENV_FILES=$(echo "$STAGED" | grep -E "^\.env($|\.[^e])" || true)
if [ -n "$ENV_FILES" ]; then
  echo ""
  echo "❌ BLOCKED: Attempting to commit .env file(s)."
  echo "   Use .env.example for safe placeholders."
  echo "   Files:"
  echo "$ENV_FILES" | sed 's/^/   /'
  echo ""
  exit 1
fi

# 3. Check for obvious secret patterns in staged TypeScript/JavaScript
STAGED_CODE=$(echo "$STAGED" | grep -E "\.(ts|tsx|js|jsx)$" || true)
if [ -n "$STAGED_CODE" ]; then
  # Check for hardcoded JWT secrets
  for f in $STAGED_CODE; do
    if git show ":$f" 2>/dev/null | grep -qE "your-secret-key-here|CHANGE_ME|sk-[a-zA-Z0-9]{32,}"; then
      echo "⚠️  Possible placeholder/secret in: $f"
      echo "   Please verify no real secrets are committed."
    fi
  done
fi

echo "✅ pre-commit checks passed"
HOOK

chmod +x "${HOOKS_DIR}/pre-commit"
echo "  ✅ pre-commit hook installed"

# ── commit-msg ────────────────────────────────────────────────────────────────
cat > "${HOOKS_DIR}/commit-msg" <<'HOOK'
#!/usr/bin/env sh
# commit-msg: validates conventional commit format.
# Format: type(scope): description
# Types: feat|fix|chore|docs|test|refactor|perf|ci|infra|style|revert
MSG=$(cat "$1")
PATTERN="^(feat|fix|chore|docs|test|refactor|perf|ci|infra|style|revert|build)(\(.+\))?: .{1,100}$"

# Allow merge commits and auto-commits
if echo "$MSG" | grep -qE "^(Merge |Auto-commit|\[AUTO-COMMIT\])"; then
  exit 0
fi

if ! echo "$MSG" | head -1 | grep -qE "$PATTERN"; then
  echo ""
  echo "❌ Bad commit message format."
  echo "   Expected: type(scope): description"
  echo "   Types:    feat|fix|chore|docs|test|refactor|perf|ci|infra|style|revert"
  echo "   Example:  feat(api): add message reactions endpoint"
  echo "   Got:      $(echo "$MSG" | head -1)"
  echo ""
  exit 1
fi

exit 0
HOOK

chmod +x "${HOOKS_DIR}/commit-msg"
echo "  ✅ commit-msg hook installed"

echo ""
echo "✅ All hooks installed. They will run on every git commit."
echo "   To skip in an emergency: git commit --no-verify"
