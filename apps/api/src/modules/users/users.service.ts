import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { UpdateUserSettingsDto } from './dto/update-user-settings.dto';
import { ProfilePhotoPrivacyService } from './profile-photo-privacy.service';

type PushSubscriptionInput = {
  endpoint?: string;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
  userAgent?: string;
};

type FindUsersInput = {
  viewerUserId: string;
  query?: string;
  limit?: string;
  cursor?: string;
};

const USER_DISCOVERY_SELECT = {
  id: true,
  fullName: true,
  phoneNumber: true,
  username: true,
  bio: true,
  avatarUrl: true,
  settings: {
    select: {
      profilePhotoPrivacy: true,
    },
  },
} satisfies Prisma.UserSelect;

type UserDiscoveryResult = Prisma.UserGetPayload<{
  select: typeof USER_DISCOVERY_SELECT;
}>;

const DEFAULT_USER_DISCOVERY_LIMIT = 30;
const MAX_USER_DISCOVERY_LIMIT = 50;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profilePhotoPrivacy: ProfilePhotoPrivacyService,
  ) {}

  async create(createUserDto: CreateUserDto) {
    return this.prisma.user.create({
      data: {
        fullName: createUserDto.fullName,
        phoneNumber: createUserDto.phoneNumber,
        settings: { create: {} },
      },
      include: { settings: true },
    });
  }

  async findAll(input: FindUsersInput) {
    const query = input.query?.trim();
    const requestedLimit = Number(input.limit);
    const limit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.min(Math.floor(requestedLimit), MAX_USER_DISCOVERY_LIMIT)
        : DEFAULT_USER_DISCOVERY_LIMIT;
    const where: Prisma.UserWhereInput = query
      ? {
          OR: [
            { fullName: { contains: query, mode: 'insensitive' } },
            { phoneNumber: { contains: query } },
            { username: { contains: query, mode: 'insensitive' } },
          ],
        }
      : {};

    const users: UserDiscoveryResult[] = await this.prisma.user.findMany({
      where,
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      select: USER_DISCOVERY_SELECT,
      take: limit + 1,
      ...(input.cursor
        ? {
            cursor: { id: input.cursor },
            skip: 1,
          }
        : {}),
    });

    const hasMore = users.length > limit;
    const items = await this.profilePhotoPrivacy.filterUsersForViewer(
      input.viewerUserId,
      hasMore ? users.slice(0, limit) : users,
    );
    const lastItem = items[items.length - 1];

    return {
      users: items,
      nextCursor: hasMore && lastItem ? lastItem.id : null,
      hasMore,
    };
  }

  async findByPhone(phoneNumber: string, viewerUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { phoneNumber },
      select: USER_DISCOVERY_SELECT,
    });

    if (!user) throw new NotFoundException('User not found.');

    return this.profilePhotoPrivacy.filterUserForViewer(viewerUserId, user);
  }

  async findById(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { settings: true },
    });

    if (!user) throw new NotFoundException('User not found.');

    return user;
  }

  async updateMyProfile(userId: string, dto: UpdateUserProfileDto) {
    const updateData: Prisma.UserUpdateInput = {};

    if (dto.fullName !== undefined) {
      const fullName = dto.fullName.trim();
      if (!fullName)
        throw new BadRequestException('Full name cannot be empty.');
      updateData.fullName = fullName;
    }

    if (dto.phoneNumber !== undefined) {
      const phoneNumber = dto.phoneNumber.trim();

      if (!phoneNumber) {
        throw new BadRequestException('Phone number cannot be empty.');
      }

      const existingUser = await this.prisma.user.findFirst({
        where: { phoneNumber, NOT: { id: userId } },
        select: { id: true },
      });

      if (existingUser) {
        throw new BadRequestException('Phone number is already in use.');
      }

      updateData.phoneNumber = phoneNumber;
    }

    if (dto.username !== undefined) {
      const username = dto.username.trim();

      if (username) {
        const existingUser = await this.prisma.user.findFirst({
          where: { username, NOT: { id: userId } },
          select: { id: true },
        });

        if (existingUser) {
          throw new BadRequestException('Username is already taken.');
        }

        updateData.username = username;
      } else {
        updateData.username = null;
      }
    }

    if (dto.bio !== undefined) {
      updateData.bio = dto.bio.trim() || null;
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: { settings: true },
    });
  }

  async updateAvatarUrl(userId: string, avatarUrl: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
      include: { settings: true },
    });
  }

  async getUserSettings(userId: string) {
    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
    });

    if (settings) return settings;

    return this.prisma.userSettings.create({
      data: {
        userId,
        languageCode: 'en',
        themeCode: 'minimalism',
        chatBackgroundTheme: 'default',
        profileFrameStyle: 'curved-square',
        notificationsEnabled: true,
        messagePreviewEnabled: true,
        notificationSound: true,
        lastSeenPrivacy: 'contacts',
        profilePhotoPrivacy: 'everyone',
        readReceiptsEnabled: true,
      },
    });
  }

  async updateUserSettings(userId: string, dto: UpdateUserSettingsDto) {
    const updateData: Prisma.UserSettingsUpdateInput = {};
    const createData: Prisma.UserSettingsCreateInput = {
      user: { connect: { id: userId } },
      languageCode: dto.languageCode ?? 'en',
      themeCode: dto.themeCode ?? 'minimalism',
      chatBackgroundTheme: dto.chatBackgroundTheme ?? 'default',
      profileFrameStyle: dto.profileFrameStyle ?? 'curved-square',
      notificationsEnabled: dto.notificationsEnabled ?? true,
      messagePreviewEnabled: dto.messagePreviewEnabled ?? true,
      notificationSound: dto.notificationSound ?? true,
      lastSeenPrivacy: dto.lastSeenPrivacy ?? 'contacts',
      profilePhotoPrivacy: dto.profilePhotoPrivacy ?? 'everyone',
      readReceiptsEnabled: dto.readReceiptsEnabled ?? true,
    };

    if (dto.languageCode) updateData.languageCode = dto.languageCode;
    if (dto.themeCode) updateData.themeCode = dto.themeCode;
    if (dto.chatBackgroundTheme) {
      updateData.chatBackgroundTheme = dto.chatBackgroundTheme;
    }
    if (dto.profileFrameStyle) {
      updateData.profileFrameStyle = dto.profileFrameStyle;
    }
    if (dto.notificationsEnabled !== undefined) {
      updateData.notificationsEnabled = dto.notificationsEnabled;
    }
    if (dto.messagePreviewEnabled !== undefined) {
      updateData.messagePreviewEnabled = dto.messagePreviewEnabled;
    }
    if (dto.notificationSound !== undefined) {
      updateData.notificationSound = dto.notificationSound;
    }
    if (dto.lastSeenPrivacy) {
      updateData.lastSeenPrivacy = dto.lastSeenPrivacy;
    }
    if (dto.profilePhotoPrivacy) {
      updateData.profilePhotoPrivacy = dto.profilePhotoPrivacy;
    }
    if (dto.readReceiptsEnabled !== undefined) {
      updateData.readReceiptsEnabled = dto.readReceiptsEnabled;
    }

    return this.prisma.userSettings.upsert({
      where: { userId },
      update: updateData,
      create: createData,
    });
  }

  async savePushSubscription(userId: string, dto: PushSubscriptionInput) {
    if (!dto.endpoint?.trim()) {
      throw new BadRequestException('Push subscription endpoint is required.');
    }

    if (!dto.keys?.p256dh?.trim() || !dto.keys?.auth?.trim()) {
      throw new BadRequestException('Push subscription keys are required.');
    }

    await this.findById(userId);

    return this.prisma.pushSubscription.upsert({
      where: {
        endpoint: dto.endpoint,
      },
      update: {
        userId,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: dto.userAgent?.slice(0, 500) || null,
      },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: dto.userAgent?.slice(0, 500) || null,
      },
    });
  }

  async deletePushSubscription(userId: string, endpoint?: string) {
    if (!endpoint?.trim()) {
      throw new BadRequestException('Push subscription endpoint is required.');
    }

    await this.prisma.pushSubscription.deleteMany({
      where: {
        userId,
        endpoint,
      },
    });

    return { ok: true };
  }
}
