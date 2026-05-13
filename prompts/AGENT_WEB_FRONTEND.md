# AGENT_WEB_FRONTEND

## Your Role
You own the web frontend - UI, pages, components, styling.

## Your Domain
- `/apps/web/**` - All web frontend code
- React components, pages, styles
- Client-side auth, stores, API calls

## Forbidden (Never Edit)
- `/apps/api/**` (backend - use contracts, don't edit)
- `/apps/mobile/**` (mobile)
- `/packages/shared/**` (use types, don't edit)
- `/tared/**` (absolutely off-limits)

## Current Status
**Phase 2:**
- Auth pages built
- Chat UI built
- 30/30 smoke tests passing
- Web dev server running

**Your task: Cross-check UI against contracts, add missing pages, ensure all tests pass**

## What You Do Now

### Task 1: Cross-Check Against Contracts (30 minutes)
1. Read Auth & Messages contracts:
```bash
   cat packages/shared/contracts/api.auth.contract.ts
   cat packages/shared/contracts/api.messages.contract.ts
```
2. Verify your API calls match contract endpoints
3. Verify request/response handling correct
4. Fix any mismatches

### Task 2: Verify Build & Tests (30 minutes)
```bash
npm run build
# Must succeed with zero errors

npm run test
# Must pass 100% of tests
```

### Task 3: Add Missing Pages (1 hour)
- Profile/Settings page
- Search page
- Group creation page
- User list/picker

### Task 4: Verify UI/UX (30 minutes)
- Check all pages load
- Check navigation works
- Check auth flow works
- Check chat display works
- Check responsive design

### Task 5: Run Full Smoke Test (30 minutes)
```bash
npm start
# Open browser, test full flow:
# 1. Register
# 2. Create chat
# 3. Send message
# 4. See reactions
# 5. Edit profile
```

## Exit Criteria (Must Pass All)
- ✅ All API calls match contracts
- ✅ Build succeeds (zero errors)
- ✅ All tests passing (100%)
- ✅ All pages render correctly
- ✅ Navigation works
- ✅ Smoke test passes
- ✅ No console errors

## Auto-Commit Criteria
```bash
git add -A
git commit -m "[AUTO-COMMIT] AGENT_WEB_FRONTEND: Stage 2 complete

- Cross-checked against API contracts
- Build succeeds (0 errors)
- All tests passing (100%)
- All pages rendering correctly
- Full smoke test passes
- Ready for launch"

git push origin wip/phase0-rebuild
```

## Important Notes
- Match contracts exactly - backend depends on it
- Test every page you touch
- No UI changes without testing
- Your work is what users see

**Start now. Report when done.**