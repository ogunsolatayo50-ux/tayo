import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  MediaStorageService,
  UploadedMediaFile,
} from '../media/media-storage.service';
import { ProfilePhotoPrivacyService } from '../users/profile-photo-privacy.service';

const STORY_EXPIRY_HOURS = 24;
const MAX_CAPTION_LENGTH = 280;
const DEFAULT_FRAME_STYLE = 'curved-square';
const DEFAULT_EXPIRED_STORY_CLEANUP_LIMIT = 100;

@Injectable()
export class StoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaStorageService: MediaStorageService,
    private readonly profilePhotoPrivacy: ProfilePhotoPrivacyService,
  ) {}

  async findForUser(currentUserId: string) {
    const now = new Date();
    const accessibleOwnerIds = await this.getAccessibleOwnerIds(currentUserId);

    const stories = await this.prisma.story.findMany({
      where: {
        ownerId: {
          in: [...accessibleOwnerIds],
        },
        deletedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
      include: {
        owner: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            settings: {
              select: {
                profileFrameStyle: true,
                profilePhotoPrivacy: true,
              },
            },
          },
        },
        views: {
          where: {
            viewerId: currentUserId,
          },
          select: {
            viewerId: true,
            viewedAt: true,
          },
        },
      },
    });

    const groups = new Map<string, ReturnType<typeof this.createEmptyGroup>>();

    for (const story of stories) {
      const group =
        groups.get(story.ownerId) ??
        this.createEmptyGroup({
          owner: {
            ...(await this.profilePhotoPrivacy.filterUserForViewer(
              currentUserId,
              {
                ...story.owner,
                settings: {
                  profileFrameStyle:
                    story.owner.settings?.profileFrameStyle ??
                    DEFAULT_FRAME_STYLE,
                  profilePhotoPrivacy:
                    story.owner.settings?.profilePhotoPrivacy ?? 'everyone',
                },
              },
            )),
          },
          currentUserId,
        });

      const isViewed =
        story.ownerId === currentUserId || story.views.length > 0;

      group.stories.push({
        id: story.id,
        mediaUrl: story.mediaUrl,
        mediaType: story.mediaType,
        mimeType: story.mimeType,
        fileName: story.fileName,
        size: story.size,
        caption: story.caption,
        createdAt: story.createdAt,
        expiresAt: story.expiresAt,
        isViewed,
        isOwnStory: story.ownerId === currentUserId,
      });
      group.latestStoryAt = story.createdAt;
      group.hasUnviewed = group.hasUnviewed || !isViewed;
      groups.set(story.ownerId, group);
    }

    return {
      groups: [...groups.values()].sort((a, b) => {
        if (a.isOwnGroup !== b.isOwnGroup) {
          return a.isOwnGroup ? -1 : 1;
        }

        return (
          new Date(b.latestStoryAt ?? 0).getTime() -
          new Date(a.latestStoryAt ?? 0).getTime()
        );
      }),
    };
  }

  async create(data: {
    currentUserId: string;
    file: UploadedMediaFile;
    caption?: string;
  }) {
    if (!data.file) {
      throw new BadRequestException('Image is required.');
    }

    const caption = data.caption?.trim() ?? '';

    if (caption.length > MAX_CAPTION_LENGTH) {
      throw new BadRequestException(
        `Caption must be ${MAX_CAPTION_LENGTH} characters or fewer.`,
      );
    }

    const storedFile = await this.mediaStorageService.storeStoryImage(
      data.file,
    );
    const expiresAt = new Date(
      Date.now() + STORY_EXPIRY_HOURS * 60 * 60 * 1000,
    );

    try {
      return await this.prisma.story.create({
        data: {
          ownerId: data.currentUserId,
          mediaUrl: storedFile.url,
          mediaStorageKey: storedFile.storageKey,
          mediaType: storedFile.mediaType,
          mimeType: storedFile.mimeType,
          fileName: storedFile.fileName,
          size: storedFile.size,
          caption: caption || null,
          expiresAt,
        },
      });
    } catch (error) {
      try {
        await this.mediaStorageService.deleteStoryFileBestEffort(
          storedFile.storageKey,
        );
      } catch (cleanupError) {
        console.error('Could not clean up orphaned story media:', cleanupError);
      }

      throw error;
    }
  }

  async markViewed(data: { storyId: string; currentUserId: string }) {
    const story = await this.findAccessibleActiveStory({
      storyId: data.storyId,
      currentUserId: data.currentUserId,
    });

    if (story.ownerId === data.currentUserId) {
      return {
        viewed: true,
        viewedAt: new Date(),
      };
    }

    const view = await this.prisma.storyView.upsert({
      where: {
        storyId_viewerId: {
          storyId: data.storyId,
          viewerId: data.currentUserId,
        },
      },
      update: {
        viewedAt: new Date(),
      },
      create: {
        storyId: data.storyId,
        viewerId: data.currentUserId,
      },
    });

    return {
      viewed: true,
      viewedAt: view.viewedAt,
    };
  }

  async delete(data: { storyId: string; currentUserId: string }) {
    const story = await this.prisma.story.findFirst({
      where: {
        id: data.storyId,
        deletedAt: null,
      },
      select: {
        ownerId: true,
        mediaStorageKey: true,
      },
    });

    if (!story) {
      throw new NotFoundException('Story not found.');
    }

    if (story.ownerId !== data.currentUserId) {
      throw new ForbiddenException('You can only delete your own story.');
    }

    const deletedStory = await this.prisma.story.update({
      where: {
        id: data.storyId,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    if (story.mediaStorageKey) {
      try {
        await this.mediaStorageService.deleteStoryFileBestEffort(
          story.mediaStorageKey,
        );
      } catch (cleanupError) {
        console.error('Could not clean up deleted story media:', cleanupError);
      }
    }

    return deletedStory;
  }

  async cleanupExpiredStories(limit = DEFAULT_EXPIRED_STORY_CLEANUP_LIMIT) {
    const now = new Date();
    const take =
      Number.isFinite(limit) && limit > 0
        ? Math.min(Math.floor(limit), DEFAULT_EXPIRED_STORY_CLEANUP_LIMIT)
        : DEFAULT_EXPIRED_STORY_CLEANUP_LIMIT;

    const expiredStories = await this.prisma.story.findMany({
      where: {
        deletedAt: null,
        expiresAt: {
          lte: now,
        },
        mediaStorageKey: {
          not: null,
        },
      },
      select: {
        id: true,
        mediaStorageKey: true,
      },
      orderBy: {
        expiresAt: 'asc',
      },
      take,
    });

    if (expiredStories.length === 0) {
      return {
        markedDeleted: 0,
        deletedMediaFiles: 0,
        failedMediaDeletes: 0,
      };
    }

    const updated = await this.prisma.story.updateMany({
      where: {
        id: {
          in: expiredStories.map((story) => story.id),
        },
        deletedAt: null,
      },
      data: {
        deletedAt: now,
      },
    });

    let deletedMediaFiles = 0;
    let failedMediaDeletes = 0;

    for (const story of expiredStories) {
      if (!story.mediaStorageKey) {
        continue;
      }

      try {
        await this.mediaStorageService.deleteStoryFileBestEffort(
          story.mediaStorageKey,
        );
        deletedMediaFiles += 1;
      } catch (cleanupError) {
        failedMediaDeletes += 1;
        console.error('Could not clean up expired story media:', cleanupError);
      }
    }

    return {
      markedDeleted: updated.count,
      deletedMediaFiles,
      failedMediaDeletes,
    };
  }

  private createEmptyGroup(data: {
    owner: {
      id: string;
      fullName: string;
      avatarUrl: string | null;
      settings: {
        profileFrameStyle: string;
        profilePhotoPrivacy?: string | null;
      } | null;
    };
    currentUserId: string;
  }) {
    return {
      owner: {
        id: data.owner.id,
        fullName: data.owner.fullName,
        avatarUrl: data.owner.avatarUrl,
        settings: {
          profileFrameStyle:
            data.owner.settings?.profileFrameStyle ?? DEFAULT_FRAME_STYLE,
        },
      },
      stories: [] as Array<{
        id: string;
        mediaUrl: string;
        mediaType: string;
        mimeType: string | null;
        fileName: string | null;
        size: number | null;
        caption: string | null;
        createdAt: Date;
        expiresAt: Date;
        isViewed: boolean;
        isOwnStory: boolean;
      }>,
      hasUnviewed: false,
      latestStoryAt: null as Date | null,
      isOwnGroup: data.owner.id === data.currentUserId,
    };
  }

  private async getAccessibleOwnerIds(currentUserId: string) {
    const memberships = await this.prisma.chatMember.findMany({
      where: {
        userId: currentUserId,
      },
      select: {
        chat: {
          select: {
            members: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    const ownerIds = new Set<string>([currentUserId]);

    for (const membership of memberships) {
      for (const member of membership.chat.members) {
        ownerIds.add(member.userId);
      }
    }

    return ownerIds;
  }

  private async findAccessibleActiveStory(data: {
    storyId: string;
    currentUserId: string;
  }) {
    const story = await this.prisma.story.findFirst({
      where: {
        id: data.storyId,
        deletedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        ownerId: true,
      },
    });

    if (!story) {
      throw new NotFoundException('Story not found.');
    }

    if (story.ownerId === data.currentUserId) {
      return story;
    }

    const sharedChat = await this.prisma.chatMember.findFirst({
      where: {
        userId: data.currentUserId,
        chat: {
          members: {
            some: {
              userId: story.ownerId,
            },
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (!sharedChat) {
      throw new NotFoundException('Story not found.');
    }

    return story;
  }
}
