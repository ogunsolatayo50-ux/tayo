import { Module } from '@nestjs/common';
import { CallsModule } from '../calls/calls.module';
import { ChatsModule } from '../chats/chats.module';
import { MediaModule } from '../media/media.module';
import { UsersModule } from '../users/users.module';
import { MessagesController } from './messages.controller';
import { MessagesGateway } from './gateway/messages.gateway';
import { MessagesService } from './messages.service';

@Module({
  imports: [CallsModule, ChatsModule, MediaModule, UsersModule],
  controllers: [MessagesController],
  providers: [MessagesService, MessagesGateway],
  exports: [MessagesService],
})
export class MessagesModule {}
