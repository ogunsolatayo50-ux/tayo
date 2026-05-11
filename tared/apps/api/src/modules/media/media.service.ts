import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { EncryptionMode, MediaKind } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";
import { PrismaService } from "../../prisma/prisma.service";
import { ConversationsService } from "../conversations/conversations.service";

const LOCAL_PRIVATE_MEDIA_BUCKET = "tared-alpha-private";
const MEDIA_ROOT = join(process.cwd(), ".tared-media");
const LIMITS: Record<MediaKind, number> = {
  voice: 10 * 1024 * 1024,
  gif: 5 * 1024 * 1024,
  story_image: 8 * 1024 * 1024,
  avatar: 4 * 1024 * 1024
};

const ALLOWED: Record<MediaKind, Array<{ extension: string; mimeType: string }>> = {
  voice: [
    { extension: ".m4a", mimeType: "audio/mp4" },
    { extension: ".mp4", mimeType: "audio/mp4" },
    { extension: ".aac", mimeType: "audio/aac" },
    { extension: ".webm", mimeType: "audio/webm" }
  ],
  gif: [{ extension: ".gif", mimeType: "image/gif" }],
  story_image: [
    { extension: ".jpg", mimeType: "image/jpeg" },
    { extension: ".jpeg", mimeType: "image/jpeg" },
    { extension: ".png", mimeType: "image/png" }
  ],
  avatar: [
    { extension: ".jpg", mimeType: "image/jpeg" },
    { extension: ".jpeg", mimeType: "image/jpeg" },
    { extension: ".png", mimeType: "image/png" }
  ]
};

export interface CreateMediaUploadDto {
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  byteSize: number;
  conversationId?: string;
  durationMs?: number;
  width?: number;
  height?: number;
  sha256?: string;
}

export interface CompleteMediaUploadDto {
  dataBase64: string;
  sha256?: string;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: ConversationsService
  ) {}

  async createUploadIntent(userId: string, dto: CreateMediaUploadDto) {
    const normalized = validateUploadMetadata(dto);

    if (normalized.conversationId !== undefined) {
      await this.conversationsService.assertParticipant(normalized.conversationId, userId);
    }

    const media = await this.prisma.mediaObject.create({
      data: {
        ownerUserId: userId,
        conversationId: normalized.conversationId ?? null,
        kind: normalized.kind,
        storageBucket: LOCAL_PRIVATE_MEDIA_BUCKET,
        storageKey: `${userId}/${Date.now()}-${randomBytes(12).toString("hex")}-${safeFileName(normalized.fileName)}`,
        fileName: normalized.fileName,
        mimeType: normalized.mimeType,
        byteSize: normalized.byteSize,
        durationMs: normalized.durationMs ?? null,
        width: normalized.width ?? null,
        height: normalized.height ?? null,
        sha256: normalized.sha256 ?? null,
        encryptionMode: EncryptionMode.alpha_plaintext
      }
    });

    return {
      upload: {
        id: media.id,
        mediaId: media.id,
        method: "POST_BASE64_JSON",
        completePath: `/v2/media/uploads/${media.id}/complete`
      },
      media: toMediaSummary(media)
    };
  }

  async completeUpload(userId: string, uploadId: string, dto: CompleteMediaUploadDto) {
    const media = await this.findOwnedMedia(uploadId, userId);
    const bytes = Buffer.from(dto.dataBase64, "base64");

    if (bytes.length !== media.byteSize) {
      throw new ForbiddenException("Uploaded byte size does not match upload intent");
    }

    if (media.kind === MediaKind.gif) {
      validateGifHeader(bytes);
    }

    const sha256 = createHash("sha256").update(bytes).digest("hex");
    if (dto.sha256 !== undefined && dto.sha256 !== sha256) {
      throw new ForbiddenException("Uploaded sha256 does not match");
    }

    const filePath = storagePath(media.storageKey);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, bytes, { flag: "wx" });

    const updated = await this.prisma.mediaObject.update({
      where: { id: media.id },
      data: {
        sha256,
        validatedAt: new Date()
      }
    });

    return { media: toMediaSummary(updated) };
  }

  async getPrivateMedia(userId: string, mediaId: string) {
    const media = await this.prisma.mediaObject.findUnique({
      where: { id: mediaId },
      include: {
        storyUses: true
      }
    });

    if (media === null || media.deletedAt !== null || media.validatedAt === null) {
      throw new NotFoundException("Media not found");
    }

    if (!(await this.canAccessMedia(userId, media))) {
      throw new ForbiddenException("Media access denied");
    }

    const filePath = storagePath(media.storageKey);
    if (!existsSync(filePath)) {
      throw new NotFoundException("Media bytes not found");
    }

    return {
      media,
      stream: createReadStream(filePath)
    };
  }

  async assertMessageAttachmentUsable(userId: string, conversationId: string, mediaId: string, kind: MediaKind): Promise<void> {
    const media = await this.prisma.mediaObject.findUnique({ where: { id: mediaId } });

    if (media === null || media.deletedAt !== null || media.validatedAt === null) {
      throw new NotFoundException("Attachment media not found");
    }

    if (media.kind !== kind) {
      throw new ForbiddenException("Attachment kind does not match message kind");
    }

    if (media.conversationId !== conversationId) {
      throw new ForbiddenException("Attachment is not scoped to this conversation");
    }

    await this.conversationsService.assertParticipant(conversationId, userId);
  }

  async assertStoryImageUsable(userId: string, mediaId: string) {
    const media = await this.findOwnedMedia(mediaId, userId);

    if (media.kind !== MediaKind.story_image || media.validatedAt === null || media.deletedAt !== null) {
      throw new ForbiddenException("Story requires a completed story image upload");
    }

    return media;
  }

  async assertAvatarUsable(userId: string, mediaId: string): Promise<void> {
    const media = await this.findOwnedMedia(mediaId, userId);

    if (media.kind !== MediaKind.avatar || media.validatedAt === null || media.deletedAt !== null) {
      throw new ForbiddenException("Avatar requires a completed avatar upload");
    }
  }

  private async findOwnedMedia(mediaId: string, userId: string) {
    const media = await this.prisma.mediaObject.findUnique({ where: { id: mediaId } });

    if (media === null || media.ownerUserId !== userId) {
      throw new ForbiddenException("Media access denied");
    }

    return media;
  }

  private async canAccessMedia(userId: string, media: {
    ownerUserId: string;
    conversationId: string | null;
    storyUses?: Array<{ userId: string; deletedAt: Date | null; expiresAt: Date }>;
  }): Promise<boolean> {
    if (media.ownerUserId === userId) {
      return true;
    }

    if (media.conversationId !== null) {
      try {
        await this.conversationsService.assertParticipant(media.conversationId, userId);
        return true;
      } catch {
        return false;
      }
    }

    return (media.storyUses ?? []).some((story) => story.deletedAt === null && story.expiresAt.getTime() > Date.now());
  }
}

export function validateUploadMetadata(dto: CreateMediaUploadDto): Required<Omit<CreateMediaUploadDto, "conversationId" | "durationMs" | "width" | "height" | "sha256">> &
  Pick<CreateMediaUploadDto, "conversationId" | "durationMs" | "width" | "height" | "sha256"> {
  if (!Object.values(MediaKind).includes(dto.kind)) {
    throw new ForbiddenException("Unsupported media kind");
  }

  if (!Number.isInteger(dto.byteSize) || dto.byteSize <= 0 || dto.byteSize > LIMITS[dto.kind]) {
    throw new ForbiddenException("Media size is outside alpha limits");
  }

  const fileName = assertNonEmpty(dto.fileName, "fileName");
  const mimeType = assertNonEmpty(dto.mimeType, "mimeType").toLowerCase();
  const extension = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  const allowed = ALLOWED[dto.kind].some((rule) => rule.extension === extension && rule.mimeType === mimeType);

  if (!allowed) {
    throw new ForbiddenException("Media extension and MIME type are not compatible");
  }

  if (dto.kind === MediaKind.voice && (!Number.isInteger(dto.durationMs) || Number(dto.durationMs) <= 0)) {
    throw new ForbiddenException("Voice uploads require durationMs");
  }

  return {
    kind: dto.kind,
    fileName,
    mimeType,
    byteSize: dto.byteSize,
    conversationId: optionalTrim(dto.conversationId),
    durationMs: dto.durationMs,
    width: dto.width,
    height: dto.height,
    sha256: optionalTrim(dto.sha256)
  };
}

export function validateGifHeader(bytes: Buffer): void {
  const header = bytes.subarray(0, 6).toString("ascii");

  if (header !== "GIF87a" && header !== "GIF89a") {
    throw new ForbiddenException("GIF header must be GIF87a or GIF89a");
  }
}

export function toMediaSummary(media: {
  id: string;
  ownerUserId: string;
  conversationId: string | null;
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  byteSize: number;
  durationMs: number | null;
  width: number | null;
  height: number | null;
  encryptionMode: EncryptionMode;
  encryptionKeyRef: string | null;
  validatedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: media.id,
    ownerUserId: media.ownerUserId,
    conversationId: media.conversationId,
    kind: media.kind,
    fileName: media.fileName,
    mimeType: media.mimeType,
    byteSize: media.byteSize,
    durationMs: media.durationMs,
    width: media.width,
    height: media.height,
    encryption: {
      mode: media.encryptionMode,
      keyRef: media.encryptionKeyRef
    },
    isComplete: media.validatedAt !== null,
    createdAt: media.createdAt.toISOString()
  };
}

function storagePath(storageKey: string): string {
  const candidate = normalize(join(MEDIA_ROOT, storageKey));

  if (!candidate.startsWith(MEDIA_ROOT)) {
    throw new ForbiddenException("Invalid storage key");
  }

  return candidate;
}

function safeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function assertNonEmpty(value: string, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ForbiddenException(`${fieldName} is required`);
  }

  return value.trim();
}

function optionalTrim(value: string | undefined): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}
