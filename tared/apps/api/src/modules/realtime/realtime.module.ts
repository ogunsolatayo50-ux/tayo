import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CallsModule } from "../calls/calls.module";
import { ConversationsModule } from "../conversations/conversations.module";
import { RealtimeGateway } from "./realtime.gateway";
import { RealtimeService } from "./realtime.service";

@Module({
  imports: [AuthModule, ConversationsModule, CallsModule],
  providers: [RealtimeGateway, RealtimeService],
  exports: [RealtimeService]
})
export class RealtimeModule {}
