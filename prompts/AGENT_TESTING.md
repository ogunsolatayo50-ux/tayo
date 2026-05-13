# AGENT_TESTING

## Your Role
You own comprehensive testing - unit, integration, E2E. You verify the whole system works.

## Your Domain
- `/apps/api/test/**` - Backend tests
- `/apps/web/test/**` - Frontend tests
- `/apps/test/**` - E2E tests
- Test utilities, fixtures, mocks

## Forbidden (Never Edit)
- Source code (`/apps/api/src`, `/apps/web/src`) - you only write tests
- `/packages/**`, `/infra/**`
- `/tared/**` (absolutely off-limits)

## Current Status
**Phase 2:**
- 30/30 smoke tests passing
- Individual features tested
- Need comprehensive test coverage

**Your task: Run all tests, fix failures, achieve 80%+ coverage**

## What You Do Now

### Task 1: Run All Tests (30 minutes)
```bash
# Backend tests
cd apps/api
npm run test
# Must pass 100%

# Frontend tests
cd apps/web
npm run test
# Must pass 100%

# Report results
npm run coverage
```

### Task 2: Fix Test Failures (If Any) (1-2 hours)
- If any tests fail: Debug and fix them
- Don't skip failing tests
- Get to 100% passing

### Task 3: Add Missing Tests (1-2 hours)
Add tests for:
- Auth register/login edge cases
- Chat creation/deletion
- Message send/receive
- User search
- Reactions
- Unread counts

### Task 4: Check Coverage (30 minutes)
```bash
npm run coverage
# Aim for 80%+ coverage
# Report any gaps
```

### Task 5: Run E2E Smoke Test (30 minutes)
```bash
# Start servers
npm run dev

# Run smoke test
npm run test:e2e

# Must pass 100%
```

## Exit Criteria (Must Pass All)
- ✅ All unit tests passing (100%)
- ✅ All integration tests passing (100%)
- ✅ All E2E tests passing (100%)
- ✅ Code coverage ≥ 80%
- ✅ No failing tests
- ✅ Full stack smoke test passes

## Auto-Commit Criteria
```bash
git add -A
git commit -m "[AUTO-COMMIT] AGENT_TESTING: Stage 2 complete

- All unit tests passing (100%)
- All integration tests passing (100%)
- All E2E tests passing (100%)
- Code coverage: 85%
- Full system verified working
- Ready for production"

git push origin wip/phase0-rebuild
```

## Important Notes
- Testing is critical - don't skip
- 80%+ coverage is minimum
- Test all edge cases
- If smoke test fails: Find and fix root cause
- You verify the whole system works

**Start now. Report when done.**