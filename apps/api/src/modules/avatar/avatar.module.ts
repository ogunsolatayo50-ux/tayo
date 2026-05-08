import { Module } from '@nestjs/common';
import { AvatarController } from './avatar.controller';
import { AvatarStyleService } from './avatar-style.service';

@Module({
  controllers: [AvatarController],
  providers: [AvatarStyleService],
})
export class AvatarModule {}
