import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { MediaKind } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { MediaService, toMediaSummary } from "../media/media.service";
import { RealtimeService } from "../realtime/realtime.service";

export interface CreateStoryDto {
  mediaId: string;
  captionAlpha?: string;
}

@Injectable()
export class StoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
    private readonly realtimeService: RealtimeService
  ) {}

  async createStory(userId: string, dto: CreateStoryDto) {
    const media = await this.mediaService.assertStoryImageUsable(userId, dto.mediaId);

    if (media.kind !== MediaKind.story_image) {
      throw new ForbiddenException("Story requires story image media");
    }

    const story = await this.prisma.story.create({
      data: {
        userId,
        mediaId: media.id,
        captionAlpha: normalizeCaption(dto.captionAlpha),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      },
      include: storyInclude()
    });
    const payload = toStorySummary(story);
    this.realtimeService.emitStoryCreated(payload);

    return { story: payload };
  }

  async listFeed() {
    const stories = await this.prisma.story.findMany({
      where: {
        deletedAt: null,
        expiresAt: { gt: new Date() }
      },
      include: storyInclude(),
      orderBy: { createdAt: "desc" },
      take: 100
    });

    return { stories: stories.map(toStorySummary) };
  }

  async deleteStory(userId: string, storyId: string) {
    const story = await this.prisma.story.findUnique({ where: { id: storyId } });

    if (story === null) {
      throw new NotFoundException("Story not found");
    }

    if (story.userId !== userId) {
      throw new ForbiddenException("Story access denied");
    }

    const deleted = await this.prisma.story.update({
      where: { id: storyId },
      data: { deletedAt: new Date() }
    });
    this.realtimeService.emitStoryDeleted(deleted.id, userId);

    return { ok: true };
  }
}

function storyInclude() {
  return {
    user: {
      select: {
        displayName: true
      }
    },
    media: true
  } as const;
}

function toStorySummary(story: {
  id: string;
  userId: string;
  mediaId: string;
  captionAlpha: string | null;
  createdAt: Date;
  expiresAt: Date;
  deletedAt: Date | null;
  user?: { displayName: string };
  media?: Parameters<typeof toMediaSummary>[0];
}) {
  return {
    id: story.id,
    userId: story.userId,
    displayName: story.user?.displayName ?? null,
    mediaId: story.mediaId,
    media: story.media === undefined ? null : toMediaSummary(story.media),
    captionAlpha: story.captionAlpha,
    createdAt: story.createdAt.toISOString(),
    expiresAt: story.expiresAt.toISOString(),
    deletedAt: story.deletedAt?.toISOString() ?? null
  };
}

function normalizeCaption(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed.slice(0, 160);
}
