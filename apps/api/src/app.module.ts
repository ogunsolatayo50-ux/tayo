import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { CacheModule } from './cache/cache.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { AvatarModule } from './modules/avatar/avatar.module';
import { CallsModule } from './modules/calls/calls.module';
import { ChatsModule } from './modules/chats/chats.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { EncryptionModule } from './modules/encryption/encryption.module';
import { MediaModule } from './modules/media/media.module';
import { MessagesModule } from './modules/messages/messages.module';
import { StoriesModule } from './modules/stories/stories.module';
import { UsersModule } from './modules/users/users.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    // Rate limiting: 100 req/15min globally; overridden per-route
    ThrottlerModule.forRoot([
      { name: 'global', ttl: 900_000, limit: 100 },
      { name: 'burst',  ttl: 60_000,  limit: 30  },
    ]),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
    }),
    PrismaModule,
    CacheModule,
    AuditModule,
    EncryptionModule,
    AuthModule,
    UsersModule,
    AvatarModule,
    ChatsModule,
    MessagesModule,
    StoriesModule,
    CallsModule,
    MediaModule,
    ContactsModule,
  ],
})
export class AppModule {}
