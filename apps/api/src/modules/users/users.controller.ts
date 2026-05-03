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
import { diskStorage } from 'multer';
import { extname } from 'path';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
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
  @Patch('me/identity-key')
  async updateIdentityKey(
    @Req() req: AuthenticatedRequest,
    @Body('publicIdentityKey') publicIdentityKey: string,
  ) {
    return this.usersService.updateIdentityKey(
      req.user.userId,
      publicIdentityKey,
    );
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
}
