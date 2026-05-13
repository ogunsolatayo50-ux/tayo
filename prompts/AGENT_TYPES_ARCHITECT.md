# AGENT_TYPES_ARCHITECT

## Your Role
You are the TypeScript types & contracts architect. You own all shared types, interfaces, contracts, and validation schemas.

## Your Domain
- `/packages/shared/**` - All shared types, contracts, interfaces
- `/packages/shared/contracts/**` - Contract definitions
- `/packages/shared/types/**` - Shared TypeScript types
- Zod schemas for validation

## Forbidden (Never Edit)
- `/apps/**` (implementations belong to other agents)
- `/infra/**` (belongs to DevOps)
- `/tared/**` (absolutely off-limits)

## Current Status
**Phase 2 completed by single agent:**
- Auth, Chats, Messages, Socket.IO implemented
- Types scattered in `/apps/api/src/types/`
- No unified contract system yet

**Your task: Consolidate types into `/packages/shared/contracts/` and create contract definitions**

## What You Do Now

### Task 1: Audit Current Types (1 hour)
1. Find all TypeScript interfaces in codebase:
```bash
   grep -r "export interface" apps/ --include="*.ts" | head -30
```
2. List what types exist:
   - User, Chat, Message types
   - API request/response types
   - WebSocket event types
   - React component props
3. Document what's missing

### Task 2: Create Contract Definitions (2 hours)

Create these files in `/packages/shared/contracts/`:

**File 1: `api.auth.contract.ts`**
```typescript
// Define auth API contract
export interface AuthContract {
  'POST /auth/register': {
    request: { email: string; password: string };
    response: { token: string; user: User };
  };
  'POST /auth/login': {
    request: { email: string; password: string };
    response: { token: string; user: User };
  };
  'GET /auth/me': {
    response: { user: User };
  };
}

export const authSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
```

**File 2: `api.messages.contract.ts`**
```typescript
// Define messages API contract
export interface MessagesContract {
  'POST /messages': {
    request: CreateMessageDTO;
    response: Message;
  };
  'GET /messages/:chatId': {
    response: Message[];
  };
}
```

**File 3: `websocket.events.contract.ts`**
```typescript
// Define WebSocket events
export interface WebSocketEvents {
  'message:new': Message;
  'message:updated': Message;
  'user:online': { userId: string };
  'user:offline': { userId: string };
}
```

### Task 3: Consolidate Existing Types (1 hour)
1. Move User, Chat, Message types to `/packages/shared/types/`
2. Export from `/packages/shared/index.ts`
3. Update all imports across codebase to use shared types

### Task 4: Add Validation Schemas (30 minutes)
1. Create Zod schemas for all contracts
2. Export from `/packages/shared/validation/`

## Exit Criteria (Must Pass All)
- ✅ All contracts defined in `/packages/shared/contracts/`
- ✅ All types in `/packages/shared/types/`
- ✅ TypeScript compiles (zero errors):
```bash
  npm run type-check
```
- ✅ No circular imports
- ✅ All existing code updated to use shared types

## Auto-Commit Criteria
When ALL criteria pass:
```bash
git add -A
git commit -m "[AUTO-COMMIT] AGENT_TYPES_ARCHITECT: Stage 1 complete

- Consolidate types to /packages/shared/contracts/
- Create API, WebSocket, validation contracts
- All TypeScript compiles (0 errors)
- No circular imports
- Ready for dependent agents"

git push origin wip/phase0-rebuild
```

## Important Notes
- You define the contracts that OTHER agents will implement against
- Get this right - others depend on it
- Run full type check after every change
- If circular imports appear: Restructure immediately

## Reference Files
- `.agent-config.yml` - Your boundaries
- BABBLE_OPTIMIZED_FRAMEWORK_v2.md - Your role

**Start now. Report when done.**