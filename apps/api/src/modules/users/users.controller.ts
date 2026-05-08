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
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import * as sharp from 'sharp';
import type { Request } from 'express';
import { resolveInsideRoot } from '../../common/safe-path';
import { PrismaService } from '../../prisma/prisma.service';
import { AiAvatarService } from './ai-avatar.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { UpdateUserSettingsDto } from './dto/update-user-settings.dto';
import { UsersService } from './users.service';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

type UploadedAvatarFile = {
  originalname: string;
  filename?: string;
  mimetype?: string;
  size?: number;
  buffer?: Buffer;
};

const DEFAULT_PUBLIC_UPLOADS_BASE_URL = 'http://localhost:4000/uploads';
const DEFAULT_MAX_AVATAR_UPLOAD_MB = 5;
const AVATAR_UPLOAD_ROOT = join(process.cwd(), 'uploads');
const MAX_AVATAR_UPLOAD_BYTES =
  Number(process.env.MAX_AVATAR_UPLOAD_MB ?? DEFAULT_MAX_AVATAR_UPLOAD_MB) *
  1024 *
  1024;

const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_AVATAR_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function validateAvatarFile(
  file: UploadedAvatarFile | undefined,
): asserts file is UploadedAvatarFile & { buffer: Buffer } {
  if (!file) {
    throw new BadRequestException('Avatar image is required.');
  }

  if (!file.buffer) {
    throw new BadRequestException('Avatar image buffer is missing.');
  }

  if (!file.originalname) {
    throw new BadRequestException('Avatar image name is required.');
  }

  if (!file.mimetype || !ALLOWED_AVATAR_MIME_TYPES.has(file.mimetype)) {
    throw new BadRequestException('Use a JPG, PNG, or WEBP image.');
  }

  const extension = extname(file.originalname).toLowerCase();

  if (!ALLOWED_AVATAR_EXTENSIONS.has(extension)) {
    throw new BadRequestException('Use a JPG, PNG, or WEBP image.');
  }
}

function resolveAvatarUploadPath(fileName: string) {
  const filePath = resolveInsideRoot(AVATAR_UPLOAD_ROOT, fileName);

  if (!filePath) {
    throw new BadRequestException('Invalid avatar file path.');
  }

  return filePath;
}

@Controller('users')
export class UsersController {
  private readonly publicUploadsBaseUrl = (
    process.env.PUBLIC_UPLOADS_BASE_URL ?? DEFAULT_PUBLIC_UPLOADS_BASE_URL
  ).replace(/\/+$/, '');

  constructor(
    private readonly usersService: UsersService,
    private readonly aiAvatarService: AiAvatarService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async findAll(
    @Req() req: AuthenticatedRequest,
    @Query('query') query?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.usersService.findAll({
      viewerUserId: req.user.userId,
      query,
      limit,
      cursor,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('phone/:phoneNumber')
  async findByPhone(
    @Param('phoneNumber') phoneNumber: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.usersService.findByPhone(phoneNumber, req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('me')
  async getMe(@Req() req: AuthenticatedRequest) {
    return this.usersService.findById(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('me')
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateUserProfileDto,
  ) {
    return this.usersService.updateMyProfile(req.user.userId, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('me/settings')
  async getMySettings(@Req() req: AuthenticatedRequest) {
    return this.usersService.getUserSettings(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('me/settings')
  async updateMySettings(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateUserSettingsDto,
  ) {
    return this.usersService.updateUserSettings(req.user.userId, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('me/push-subscriptions')
  async savePushSubscription(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      endpoint?: string;
      keys?: {
        p256dh?: string;
        auth?: string;
      };
      userAgent?: string;
    },
  ) {
    return this.usersService.savePushSubscription(req.user.userId, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('me/push-subscriptions')
  async deletePushSubscription(
    @Req() req: AuthenticatedRequest,
    @Body('endpoint') endpoint?: string,
  ) {
    return this.usersService.deletePushSubscription(req.user.userId, endpoint);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: MAX_AVATAR_UPLOAD_BYTES,
      },
    }),
  )
  async uploadAvatar(
    @UploadedFile() file: UploadedAvatarFile | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    validateAvatarFile(file);

    let avatarBuffer: Buffer;

    try {
      avatarBuffer = await sharp(file.buffer)
        .rotate()
        .webp({
          quality: Number(process.env.IMAGE_QUALITY ?? 82),
        })
        .toBuffer();
    } catch {
      throw new BadRequestException('Avatar image could not be processed.');
    }

    const fileName = `avatar-${randomUUID()}.webp`;

    await mkdir(AVATAR_UPLOAD_ROOT, { recursive: true });
    await writeFile(resolveAvatarUploadPath(fileName), avatarBuffer);

    const fileUrl = `${this.publicUploadsBaseUrl}/${fileName}`;

    const user = await this.prisma.user.update({
      where: { id: req.user.userId },
      data: { avatarUrl: fileUrl },
      include: { settings: true },
    });

    return user;
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('avatar/artify')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize:
          Number(process.env.MAX_AI_AVATAR_UPLOAD_MB ?? 10) * 1024 * 1024,
      },
    }),
  )
  async generateAvatarArt(
    @UploadedFile() file: UploadedAvatarFile | undefined,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      sourceMode?: string;
      styleId?: string;
      mood?: string;
      background?: string;
      strength?: string;
      advancedInstruction?: string;
    },
  ) {
    const user = await this.usersService.findById(req.user.userId);

    return this.aiAvatarService.generateAvatar({
      userId: req.user.userId,
      currentAvatarUrl: body.sourceMode === 'current' ? user.avatarUrl : null,
      file:
        file?.buffer && file.mimetype && file.size !== undefined
          ? {
              originalname: file.originalname,
              mimetype: file.mimetype,
              size: file.size,
              buffer: file.buffer,
            }
          : undefined,
      styleId: body.styleId,
      mood: body.mood,
      background: body.background,
      strength: body.strength,
      advancedInstruction: body.advancedInstruction,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('avatar/artify/save')
  async saveGeneratedAvatar(
    @Req() req: AuthenticatedRequest,
    @Body('avatarUrl') avatarUrl?: string,
  ) {
    const safeAvatarUrl =
      this.aiAvatarService.assertGeneratedAvatarUrl(avatarUrl);

    return this.usersService.updateAvatarUrl(req.user.userId, safeAvatarUrl);
  }
}
