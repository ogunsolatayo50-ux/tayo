import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import { AvatarStyleService } from './avatar-style.service';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

type MulterFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

const MAX_STYLE_UPLOAD_BYTES =
  Number(process.env.MAX_AVATAR_STYLE_UPLOAD_MB ?? 10) * 1024 * 1024;

@Controller('avatar')
export class AvatarController {
  constructor(private readonly avatarStyleService: AvatarStyleService) {}

  /**
   * 1. GET /avatar/styles
   * Returns the list of available style presets. No auth required.
   */
  @Get('styles')
  getStyles() {
    return this.avatarStyleService.getStyles();
  }

  /**
   * 2. POST /avatar/transform
   * Starts a new style transformation. Accepts a file upload (sourceMode=upload)
   * or the user's current avatar (sourceMode=current). Returns predictionId + status.
   */
  @UseGuards(AuthGuard('jwt'))
  @Post('transform')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_STYLE_UPLOAD_BYTES },
    }),
  )
  async startTransformation(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: MulterFile | undefined,
    @Body()
    body: {
      sourceMode?: string;
      styleId?: string;
      strength?: string;
      currentAvatarUrl?: string;
    },
  ) {
    return this.avatarStyleService.startTransformation({
      userId: req.user.userId,
      styleId: body.styleId ?? '',
      strength: body.strength,
      currentAvatarUrl:
        body.sourceMode === 'current' ? body.currentAvatarUrl : null,
      file:
        body.sourceMode === 'upload' && file?.buffer
          ? {
              originalname: file.originalname,
              mimetype: file.mimetype,
              size: file.size,
              buffer: file.buffer,
            }
          : undefined,
    });
  }

  /**
   * 3. GET /avatar/transform
   * Lists the authenticated user's transformation history, newest first.
   * Supports cursor-based pagination via ?limit and ?cursor.
   */
  @UseGuards(AuthGuard('jwt'))
  @Get('transform')
  async listTransformations(
    @Req() req: AuthenticatedRequest,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.avatarStyleService.listTransformations(req.user.userId, {
      limit,
      cursor,
    });
  }

  /**
   * 4. GET /avatar/transform/:predictionId
   * Polls the status of a single transformation. Syncs from Replicate when not
   * yet in a terminal state. Result is Redis-cached between poll ticks.
   */
  @UseGuards(AuthGuard('jwt'))
  @Get('transform/:predictionId')
  async getTransformationStatus(
    @Req() req: AuthenticatedRequest,
    @Param('predictionId') predictionId: string,
  ) {
    return this.avatarStyleService.getTransformationStatus(
      req.user.userId,
      predictionId,
    );
  }

  /**
   * 5. POST /avatar/transform/:predictionId/save
   * Saves the output image from a succeeded transformation as the user's avatar.
   * Returns the updated user object (same shape as GET /users/me).
   */
  @UseGuards(AuthGuard('jwt'))
  @Post('transform/:predictionId/save')
  async saveTransformedAvatar(
    @Req() req: AuthenticatedRequest,
    @Param('predictionId') predictionId: string,
  ) {
    return this.avatarStyleService.saveTransformedAvatar(
      req.user.userId,
      predictionId,
    );
  }

  /**
   * 6. DELETE /avatar/transform/:predictionId
   * Cancels an in-progress transformation on Replicate (best-effort) and
   * removes the record and any uploaded source/output files from the server.
   */
  @UseGuards(AuthGuard('jwt'))
  @Delete('transform/:predictionId')
  @HttpCode(HttpStatus.OK)
  async cancelTransformation(
    @Req() req: AuthenticatedRequest,
    @Param('predictionId') predictionId: string,
  ) {
    return this.avatarStyleService.cancelTransformation(
      req.user.userId,
      predictionId,
    );
  }
}
