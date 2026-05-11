import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { AuthModule } from "../auth/auth.module";
import { ConversationsModule } from "../conversations/conversations.module";
import { MediaModule } from "../media/media.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { MessageReactionsController, MessagesController } from "./messages.controller";
import { MessagesService } from "./messages.service";

@Module({
  imports: [AuthModule, PrismaModule, ConversationsModule, MediaModule, RealtimeModule],
  controllers: [MessagesController, MessageReactionsController],
  providers: [MessagesService],
  exports: [MessagesService]
})
export class MessagesModule {}
