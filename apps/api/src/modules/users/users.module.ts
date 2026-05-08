import { Module } from '@nestjs/common';
import { AiAvatarService } from './ai-avatar.service';
import { ProfilePhotoPrivacyService } from './profile-photo-privacy.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, AiAvatarService, ProfilePhotoPrivacyService],
  exports: [UsersService, ProfilePhotoPrivacyService],
})
export class UsersModule {}
