import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./modules/auth/auth.module";
import { CallsModule } from "./modules/calls/calls.module";
import { ConversationsModule } from "./modules/conversations/conversations.module";
import { DevicesModule } from "./modules/devices/devices.module";
import { HealthModule } from "./modules/health/health.module";
import { KeysModule } from "./modules/keys/keys.module";
import { MediaModule } from "./modules/media/media.module";
import { MessagesModule } from "./modules/messages/messages.module";
import { ProfileModule } from "./modules/profile/profile.module";
import { RealtimeModule } from "./modules/realtime/realtime.module";
import { StoriesModule } from "./modules/stories/stories.module";
import { UsersModule } from "./modules/users/users.module";
import { validateEnv } from "./config/env.validation";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    DevicesModule,
    KeysModule,
    ConversationsModule,
    RealtimeModule,
    MessagesModule,
    MediaModule,
    StoriesModule,
    ProfileModule,
    CallsModule
  ]
})
export class AppModule {}
