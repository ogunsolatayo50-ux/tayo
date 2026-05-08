import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage, memoryStorage } from 'multer';
import { extname } from 'path';
import type { Request } from 'express';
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
  filename: string;
  mimetype?: string;
  size?: number;
  buffer?: Buffer;
};

function editFileName(
  _req: Request,
  file: UploadedAvatarFile,
  callback: (error: Error | null, filename: string) => void,
) {
  const uniqueName = `${Date.now()}${extname(file.originalname)}`;
  callback(null, uniqueName);
}

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly aiAvatarService: AiAvatarService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  async findAll() {
    return this.usersService.findAll();
  }

  @Get('phone/:phoneNumber')
  async findByPhone(@Param('phoneNumber') phoneNumber: string) {
    return this.usersService.findByPhone(phoneNumber);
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
      storage: diskStorage({
        destination: './uploads',
        filename: editFileName,
      }),
    }),
  )
  async uploadAvatar(
    @UploadedFile() file: UploadedAvatarFile,
    @Req() req: AuthenticatedRequest,
  ) {
    const fileUrl = `http://localhost:4000/uploads/${file.filename}`;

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
