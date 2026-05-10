# @babble/shared

Shared types, utilities, and constants for the Babble application.

## Installation

This package is part of the monorepo. It's automatically available to all apps and packages.

## What's Included

### Types

- `User` - User profile information
- `Chat` - Chat/conversation data
- `Message` - Message data
- `Reaction` - Message reactions
- `AuthResponse` - Authentication response
- `PresenceData` - User presence information
- `SearchResult` - Search results

### Utilities

- API client configuration
- Socket.IO event definitions
- Constants and enums
- Helper functions

### Constants

- Message types
- User statuses
- HTTP status codes
- API endpoints

## Usage

### In Frontend (Next.js)

```typescript
import { User, Chat, Message } from '@babble/shared';

interface AppState {
  currentUser: User;
  currentChat: Chat;
  messages: Message[];
}
```

### In Backend (NestJS)

```typescript
import { User, Chat, Message } from '@babble/shared';

@Entity()
export class UserEntity implements User {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  // ... other fields
}
```

### In Mobile (React Native)

```typescript
import { User, Message, PresenceData } from '@babble/shared';

interface ChatStore {
  users: User[];
  messages: Message[];
}
```

## Building

```bash
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` directory.

## Development

When developing shared types, make sure to:
1. Add types to `src/types.ts`
2. Export them in `src/index.ts`
3. Run `npm run build` to compile
4. Restart development servers in other packages

## Versioning

This package follows semantic versioning:
- MAJOR: Breaking changes to types or utilities
- MINOR: New types or utilities (backwards compatible)
- PATCH: Bug fixes and documentation

## Contributing

When adding new types or utilities:
1. Add to appropriate file in `src/`
2. Add exports to `src/index.ts`
3. Update this README if needed
4. Run tests: `npm test`
5. Build: `npm run build`

## Publishing

To publish to npm (when ready):

```bash
npm version patch|minor|major
npm publish
```

(Currently used only internally as a monorepo package)

## License

UNLICENSED
