import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { ChatsService } from './chats.service';
import { CreateChatDto } from './dto/create-chat.dto';
import { AddMemberDto } from './dto/add-member.dto';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(private readonly chatsService: ChatsService) {}

  @Post()
  @HttpCode(201)
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateChatDto) {
    return this.chatsService.create(user.userId, dto);
  }

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    return this.chatsService.findUserChats(user.userId);
  }

  @Get(':id')
  async getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.chatsService.findById(id, user.userId);
  }

  @Post(':id/read')
  @HttpCode(204)
  async markRead(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { message_id?: string } = {},
  ): Promise<void> {
    await this.chatsService.markChatRead(id, user.userId, body.message_id);
  }

  @Get(':id/members')
  async listMembers(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.chatsService.listMembers(id, user.userId);
  }

  @Post(':id/members')
  @HttpCode(201)
  async addMember(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AddMemberDto,
  ) {
    return this.chatsService.addMember(id, user.userId, dto.user_id, dto.role);
  }

  @Delete(':id/members/:memberUserId')
  @HttpCode(204)
  async removeMember(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('memberUserId') memberUserId: string,
  ): Promise<void> {
    await this.chatsService.removeMember(id, user.userId, memberUserId);
  }
}
