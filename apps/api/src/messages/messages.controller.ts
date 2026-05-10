import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { MessagesService } from './messages.service';
import { SendMessageDto } from './dto/send-message.dto';
import { ReactDto } from './dto/react.dto';

@Controller()
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post('chats/:chatId/messages')
  @HttpCode(201)
  async send(
    @CurrentUser() user: AuthUser,
    @Param('chatId') chatId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.messagesService.send(chatId, user.userId, dto);
  }

  @Get('chats/:chatId/messages')
  async list(
    @CurrentUser() user: AuthUser,
    @Param('chatId') chatId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.messagesService.list(chatId, user.userId, {
      limit: limit ? parseInt(limit, 10) : undefined,
      before,
    });
  }

  @Get('messages/:id')
  async getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.messagesService.findById(id, user.userId);
  }

  @Post('chats/:chatId/messages/:messageId/read')
  @HttpCode(204)
  async markRead(
    @CurrentUser() user: AuthUser,
    @Param('chatId') chatId: string,
    @Param('messageId') messageId: string,
  ): Promise<void> {
    await this.messagesService.markRead(chatId, user.userId, messageId);
  }

  @Get('messages/:id/reactions')
  async listReactions(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.messagesService.listReactions(id, user.userId);
  }

  @Post('messages/:id/reactions')
  @HttpCode(201)
  async react(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ReactDto,
  ) {
    return this.messagesService.react(id, user.userId, dto.emoji);
  }

  @Delete('messages/:id/reactions/:emoji')
  @HttpCode(204)
  async unreact(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('emoji') emoji: string,
  ): Promise<void> {
    await this.messagesService.unreact(
      id,
      user.userId,
      decodeURIComponent(emoji),
    );
  }
}
