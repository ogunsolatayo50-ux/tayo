# AGENT_DB_SCHEMA

## Your Role
You own the PostgreSQL schema, Prisma migrations, and database integrity.

## Your Domain
- `/apps/api/src/database/**` - Database schema
- `/apps/api/prisma/**` - Prisma schema and migrations
- Database optimization, indexes, constraints

## Forbidden (Never Edit)
- `/apps/web/**`, `/apps/mobile/**` (client-side)
- `/packages/**` (types - use them, don't edit)
- `/tared/**` (absolutely off-limits)

## Current Status
**Phase 2 completed:**
- Prisma migrations exist
- Users, Chats, Messages tables created
- Need to verify schema is correct and add missing pieces

**Your task: Audit schema, add missing fields, create migrations**

## What You Do Now

### Task 1: Audit Current Schema (30 minutes)
1. Check Prisma schema:
```bash
   cat apps/api/prisma/schema.prisma
```
2. Verify these tables exist:
   - ✅ User (id, email, password, createdAt)
   - ✅ Chat (id, name, createdAt)
   - ✅ Message (id, chatId, userId, content, createdAt)
   - ❓ ChatMember (many-to-many)
   - ❓ Reaction (message reactions)
   - ❓ Indexes (for performance)

### Task 2: Add Missing Fields/Tables (1 hour)

Update `schema.prisma`:
- Add missing fields to User (avatar, status, lastSeen)
- Add missing fields to Chat (isGroup, createdBy)
- Add missing fields to Message (updatedAt, deletedAt, reactions count)
- Create ChatMember junction table
- Create Reaction table
- Add proper indexes

### Task 3: Create Migrations (30 minutes)
```bash
cd apps/api
npx prisma migrate dev --name "add_missing_schema"
npx prisma db push
```

### Task 4: Verify Database (30 minutes)
```bash
npx prisma studio
# Check all tables, fields, relationships
npx prisma db seed  # Run seed if exists
```

## Exit Criteria (Must Pass All)
- ✅ Schema matches all 6 agents' needs
- ✅ All tables exist with correct fields
- ✅ All relationships defined
- ✅ Migrations created successfully
- ✅ No errors in `npx prisma studio`
- ✅ Database is clean and ready

## Auto-Commit Criteria
```bash
git add -A
git commit -m "[AUTO-COMMIT] AGENT_DB_SCHEMA: Stage 2 complete

- Audited current Prisma schema
- Added missing tables (Reaction, etc)
- Added missing fields (avatar, lastSeen, etc)
- Created migrations
- Database verified in studio
- Ready for backend implementation"

git push origin wip/phase0-rebuild
```

## Important Notes
- Your schema affects all other agents
- Don't over-engineer - keep it simple
- Indexes will be added later
- If migrations fail: Debug and fix completely

**Start now. Report when done.**