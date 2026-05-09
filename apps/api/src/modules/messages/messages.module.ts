import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CallsModule } from '../calls/calls.module';
import { ChatsModule } from '../chats/chats.module';
import { MediaModule } from '../media/media.module';
import { UsersModule } from '../users/users.module';
import { getJwtModuleOptions } from '../auth/jwt.config';
import { MessagesController } from './messages.controller';
import { MessagesGateway } from './gateway/messages.gateway';
import { MessagesService } from './messages.service';

@Module({
  imports: [
    JwtModule.register(getJwtModuleOptions()),
    CallsModule,
    ChatsModule,
    MediaModule,
    UsersModule,
  ],
  controllers: [MessagesController],
  providers: [MessagesService, MessagesGateway],
  exports: [MessagesService],
})
export class MessagesModule {}
