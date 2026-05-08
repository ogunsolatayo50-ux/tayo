import {
  Controller,
  Get,
  Param,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import { MediaStorageService } from './media-storage.service';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

function sanitizeHeaderFileName(fileName: string) {
  return fileName.replace(/["\r\n]/g, '_');
}

@Controller('media')
export class MediaController {
  constructor(private readonly mediaStorageService: MediaStorageService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get('messages/:storageKey')
  async getMessageMedia(
    @Param('storageKey') storageKey: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const media = await this.mediaStorageService.getMessageMediaForUser(
      storageKey,
      req.user.userId,
    );

    const safeFileName = sanitizeHeaderFileName(media.fileName);

    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Content-Length', String(media.size ?? 0));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'none');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${safeFileName}"; filename*=UTF-8''${encodeURIComponent(
        media.fileName,
      )}`,
    );

    return new StreamableFile(media.stream);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('stories/:storageKey')
  async getStoryMedia(
    @Param('storageKey') storageKey: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const media = await this.mediaStorageService.getStoryMediaForUser(
      storageKey,
      req.user.userId,
    );

    const safeFileName = sanitizeHeaderFileName(media.fileName);

    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Content-Length', String(media.size ?? 0));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'none');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${safeFileName}"; filename*=UTF-8''${encodeURIComponent(
        media.fileName,
      )}`,
    );

    return new StreamableFile(media.stream);
  }
}
