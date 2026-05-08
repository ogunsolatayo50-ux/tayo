import { Module } from '@nestjs/common';
import { AiAvatarService } from './ai-avatar.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, AiAvatarService],
})
export class UsersModule {}
