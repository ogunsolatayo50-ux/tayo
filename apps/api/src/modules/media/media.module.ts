import { Module } from '@nestjs/common';
import { ChatsModule } from '../chats/chats.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { MediaController } from './media.controller';
import { MediaStorageService } from './media-storage.service';

@Module({
  imports: [PrismaModule, ChatsModule],
  controllers: [MediaController],
  providers: [MediaStorageService],
  exports: [MediaStorageService],
})
export class MediaModule {}
