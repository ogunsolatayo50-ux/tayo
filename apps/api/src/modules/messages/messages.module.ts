import { Module } from '@nestjs/common';
import { ChatsModule } from '../chats/chats.module';
import { MediaModule } from '../media/media.module';
import { MessagesController } from './messages.controller';
import { MessagesGateway } from './gateway/messages.gateway';
import { MessagesService } from './messages.service';

@Module({
  imports: [ChatsModule, MediaModule],
  controllers: [MessagesController],
  providers: [MessagesService, MessagesGateway],
  exports: [MessagesService],
})
export class MessagesModule {}
