import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { ConversationsService, CreateDirectConversationDto } from "./conversations.service";

@Controller("conversations")
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Post("direct")
  createDirect(@Body() body: CreateDirectConversationDto, @Req() request: RequestWithPrincipal) {
    return this.conversationsService.createOrGetDirectConversation(request.user.userId, body);
  }

  @Get()
  list(@Req() request: RequestWithPrincipal) {
    return this.conversationsService.listUserConversations(request.user.userId);
  }

  @Get(":conversationId")
  get(@Param("conversationId") conversationId: string, @Req() request: RequestWithPrincipal) {
    return this.conversationsService.getConversationForUser(conversationId, request.user.userId);
  }
}
