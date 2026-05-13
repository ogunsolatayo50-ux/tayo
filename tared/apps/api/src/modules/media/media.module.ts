import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { AuthModule } from "../auth/auth.module";
import { ConversationsModule } from "../conversations/conversations.module";
import { MediaController } from "./media.controller";
import { MediaStorageService } from "./media-storage.service";
import { MediaService } from "./media.service";

@Module({
  imports: [AuthModule, PrismaModule, ConversationsModule],
  controllers: [MediaController],
  providers: [MediaService, MediaStorageService],
  exports: [MediaService]
})
export class MediaModule {}
