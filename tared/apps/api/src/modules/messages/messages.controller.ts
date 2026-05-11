import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { MessagesService, SendMessageDto } from "./messages.service";

@Controller("conversations/:conversationId/messages")
@UseGuards(AuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  send(
    @Param("conversationId") conversationId: string,
    @Body() body: SendMessageDto,
    @Req() request: RequestWithPrincipal
  ) {
    return this.messagesService.sendMessage(conversationId, request.user.userId, request.user.deviceId, body);
  }

  @Get()
  list(
    @Param("conversationId") conversationId: string,
    @Query("before") before: string | undefined,
    @Query("limit") limit: string | undefined,
    @Req() request: RequestWithPrincipal
  ) {
    return this.messagesService.listMessages(conversationId, request.user.userId, before, limit);
  }
}
