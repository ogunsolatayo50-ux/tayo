import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { CreateChatDto } from './dto/create-chat.dto';
import { ChatsService } from './chats.service';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

@Controller('chats')
export class ChatsController {
  constructor(private readonly chatsService: ChatsService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createChatDto: CreateChatDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.chatsService.create(createChatDto, req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async findAll(@Req() req: AuthenticatedRequest) {
    return this.chatsService.findAllForUser(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':chatId')
  async findOne(
    @Param('chatId') chatId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.chatsService.findOneForUser(chatId, req.user.userId);
  }
}
