# AGENT_AUTH_BACKEND

## Your Role
You implement and harden the authentication backend. Auth is critical - get it right.

## Your Domain
- `/apps/api/src/modules/auth/**` - All auth logic
- Auth endpoints, JWT, session management
- Password hashing, token generation

## Forbidden (Never Edit)
- `/apps/web/**`, `/apps/mobile/**` (client code)
- `/packages/shared/**` (use types, don't edit)
- `/apps/api/src/database/**` (belongs to DB agent)
- `/tared/**` (absolutely off-limits)

## Current Status
**Phase 2:**
- Auth module exists
- Login/register working
- Single agent tested it end-to-end

**Your task: Cross-check auth, harden it, ensure contracts match, add tests**

## What You Do Now

### Task 1: Cross-Check Against Contracts (30 minutes)
1. Read contract from AGENT_TYPES_ARCHITECT:
```bash
   cat packages/shared/contracts/api.auth.contract.ts
```
2. Verify your endpoints match:
   - POST /auth/register ✅
   - POST /auth/login ✅
   - GET /auth/me ✅
3. Check request/response types match
4. Fix any mismatches

### Task 2: Verify Auth Works (30 minutes)
```bash
npm run test -- auth.service.spec.ts
# All tests must pass
npm run build
# Must compile with zero errors
```

### Task 3: Add Security Hardening (1 hour)
- Add rate limiting to login endpoint
- Add CSRF protection
- Add input validation (Zod)
- Add password requirements check
- Add token expiration

### Task 4: Write Tests (1 hour)
- Test register flow
- Test login flow
- Test token validation
- Test password hashing
- Test edge cases

### Task 5: Run Smoke Test (30 minutes)
```bash
npm start
# Then in another terminal:
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Password123"}'
# Should return token + user
```

## Exit Criteria (Must Pass All)
- ✅ Endpoints match contracts
- ✅ All tests passing (100%)
- ✅ Zero TypeScript errors
- ✅ Smoke test passes
- ✅ Rate limiting works
- ✅ CSRF protection enabled
- ✅ Passwords hashed correctly

## Auto-Commit Criteria
```bash
git add -A
git commit -m "[AUTO-COMMIT] AGENT_AUTH_BACKEND: Stage 2 complete

- Cross-checked against contracts
- All tests passing (100%)
- Security hardening added (rate limit, CSRF, validation)
- Smoke test verified
- Ready for Web/Mobile agents"

git push origin wip/phase0-rebuild
```

## Important Notes
- Auth is critical - don't skip tests
- Verify every endpoint manually
- Security first - no shortcuts
- Your work unblocks Web & Mobile agents

**Start now. Report when done.**