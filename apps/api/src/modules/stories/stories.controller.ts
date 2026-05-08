import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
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
import { StoriesService } from './stories.service';

const DEFAULT_MAX_STORY_IMAGE_SIZE_MB = 15;

const MAX_STORY_IMAGE_SIZE_BYTES =
  Number(process.env.MAX_STORY_IMAGE_MB ?? DEFAULT_MAX_STORY_IMAGE_SIZE_MB) *
  1024 *
  1024;

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

@Controller('stories')
export class StoriesController {
  constructor(private readonly storiesService: StoriesService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async findForUser(@Req() req: AuthenticatedRequest) {
    return this.storiesService.findForUser(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: MAX_STORY_IMAGE_SIZE_BYTES,
      },
    }),
  )
  async create(
    @UploadedFile() file: UploadedMediaFile | undefined,
    @Body('caption') caption: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException('Image is required.');
    }

    return this.storiesService.create({
      currentUserId: req.user.userId,
      file,
      caption,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':storyId/view')
  async markViewed(
    @Param('storyId') storyId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.storiesService.markViewed({
      storyId,
      currentUserId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':storyId')
  async delete(
    @Param('storyId') storyId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.storiesService.delete({
      storyId,
      currentUserId: req.user.userId,
    });
  }
}
