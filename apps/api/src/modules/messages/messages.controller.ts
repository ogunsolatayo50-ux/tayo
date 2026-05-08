import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request } from 'express';
import type { UploadedMediaFile } from '../media/media-storage.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';

const DEFAULT_MAX_MESSAGE_FILE_SIZE_MB = 100;

const MAX_MESSAGE_FILE_SIZE_BYTES =
  Number(
    process.env.MAX_MESSAGE_FILE_SIZE_MB ??
      process.env.MAX_UPLOAD_MB ??
      DEFAULT_MAX_MESSAGE_FILE_SIZE_MB,
  ) *
  1024 *
  1024;

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createMessageDto: CreateMessageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.create({
      ...createMessageDto,
      sender: req.user.fullName,
      senderId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('saved')
  async findSavedMessages(@Req() req: AuthenticatedRequest) {
    return this.messagesService.findSavedMessages(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':chatId')
  async findByChat(
    @Param('chatId') chatId: string,
    @Req() req: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.messagesService.findByChatPaginated({
      chatId,
      currentUserId: req.user.userId,
      cursor,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':chatId/seen')
  async markSeen(
    @Param('chatId') chatId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.markChatMessagesAsSeen(
      chatId,
      req.user.userId,
      req.user.fullName,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: MAX_MESSAGE_FILE_SIZE_BYTES,
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: UploadedMediaFile | undefined,
    @Body('chatId') chatId: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException('File is required.');
    }

    if (!chatId) {
      throw new BadRequestException('Chat ID is required.');
    }

    return this.messagesService.createFileMessage({
      chatId,
      sender: req.user.fullName,
      senderId: req.user.userId,
      file,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':messageId')
  async editMessage(
    @Param('messageId') messageId: string,
    @Body('content') content: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.editMessage({
      messageId,
      content,
      currentUserId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':messageId')
  async deleteMessage(
    @Param('messageId') messageId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.deleteMessage({
      messageId,
      currentUserId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':messageId/saved')
  async saveMessage(
    @Param('messageId') messageId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.saveMessage({
      messageId,
      currentUserId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':messageId/saved')
  async unsaveMessage(
    @Param('messageId') messageId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.unsaveMessage({
      messageId,
      currentUserId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':messageId/reactions')
  async addReaction(
    @Param('messageId') messageId: string,
    @Body('emoji') emoji: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.addReaction({
      messageId,
      emoji,
      currentUserId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':messageId/reactions')
  async removeReaction(
    @Param('messageId') messageId: string,
    @Body('emoji') bodyEmoji: string | undefined,
    @Query('emoji') queryEmoji: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messagesService.removeReaction({
      messageId,
      emoji: bodyEmoji ?? queryEmoji ?? '',
      currentUserId: req.user.userId,
    });
  }
}
