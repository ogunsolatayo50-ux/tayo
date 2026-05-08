import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type ProfilePhotoPrivacyLevel = 'everyone' | 'contacts' | 'nobody';

export type ProfilePhotoPrivacyUser = {
  id: string;
  fullName?: string;
  avatarUrl: string | null;
  settings?: {
    profilePhotoPrivacy?: string | null;
    [key: string]: unknown;
  } | null;
  [key: string]: unknown;
};

@Injectable()
export class ProfilePhotoPrivacyService {
  constructor(private readonly prisma: PrismaService) {}

  async filterUserForViewer<T extends ProfilePhotoPrivacyUser>(
    viewerUserId: string,
    user: T,
  ): Promise<T> {
    const [filteredUser] = await this.filterUsersForViewer(viewerUserId, [
      user,
    ]);

    return filteredUser;
  }

  async filterUsersForViewer<T extends ProfilePhotoPrivacyUser>(
    viewerUserId: string,
    users: T[],
  ): Promise<T[]> {
    if (users.length === 0) {
      return [];
    }

    const contactOnlyUserIds = users
      .filter(
        (user) =>
          user.id !== viewerUserId &&
          this.normalizePrivacyLevel(user.settings?.profilePhotoPrivacy) ===
            'contacts',
      )
      .map((user) => user.id);

    const sharedChatUserIds = await this.getSharedChatUserIds(
      viewerUserId,
      contactOnlyUserIds,
    );

    return users.map((user) => {
      const canSeeAvatar = this.canViewerSeeAvatar({
        viewerUserId,
        user,
        sharedChatUserIds,
      });

      return this.stripPrivacySetting({
        ...user,
        avatarUrl: canSeeAvatar ? user.avatarUrl : null,
      });
    });
  }

  private canViewerSeeAvatar(data: {
    viewerUserId: string;
    user: ProfilePhotoPrivacyUser;
    sharedChatUserIds: Set<string>;
  }) {
    if (data.viewerUserId === data.user.id) {
      return true;
    }

    const privacyLevel = this.normalizePrivacyLevel(
      data.user.settings?.profilePhotoPrivacy,
    );

    if (privacyLevel === 'everyone') {
      return true;
    }

    if (privacyLevel === 'contacts') {
      return data.sharedChatUserIds.has(data.user.id);
    }

    return false;
  }

  private normalizePrivacyLevel(
    value?: string | null,
  ): ProfilePhotoPrivacyLevel {
    if (value === 'contacts' || value === 'nobody') {
      return value;
    }

    return 'everyone';
  }

  private async getSharedChatUserIds(viewerUserId: string, userIds: string[]) {
    const candidateUserIds = Array.from(
      new Set(userIds.filter((userId) => userId && userId !== viewerUserId)),
    );

    if (candidateUserIds.length === 0) {
      return new Set<string>();
    }

    const memberships = await this.prisma.chatMember.findMany({
      where: {
        userId: viewerUserId,
        chat: {
          members: {
            some: {
              userId: {
                in: candidateUserIds,
              },
            },
          },
        },
      },
      select: {
        chat: {
          select: {
            members: {
              where: {
                userId: {
                  in: candidateUserIds,
                },
              },
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    const sharedChatUserIds = new Set<string>();

    for (const membership of memberships) {
      for (const member of membership.chat.members) {
        sharedChatUserIds.add(member.userId);
      }
    }

    return sharedChatUserIds;
  }

  private stripPrivacySetting<T extends ProfilePhotoPrivacyUser>(user: T): T {
    if (!user.settings) {
      return user;
    }

    const safeSettings = { ...user.settings };
    delete safeSettings.profilePhotoPrivacy;
    const nextUser = {
      ...user,
    };

    if (Object.keys(safeSettings).length > 0) {
      nextUser.settings = safeSettings;
    } else {
      delete nextUser.settings;
    }

    return nextUser;
  }
}
