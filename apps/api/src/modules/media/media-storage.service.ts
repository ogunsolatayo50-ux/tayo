import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import { mkdir, stat, unlink, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import * as sharp from 'sharp';
import { resolveInsideRoot } from '../../common/safe-path';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatsService } from '../chats/chats.service';

export type UploadedMediaFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

export type StoredMediaFile = {
  url: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  messageType: 'image' | 'audio' | 'video' | 'file';
};

export type StoredStoryFile = {
  url: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  mediaType: 'image';
};

const DEFAULT_MAX_FILE_SIZE_MB = 100;
const DEFAULT_MAX_STORY_IMAGE_SIZE_MB = 15;

const ALLOWED_MIME_TYPES = new Set([
  // Encrypted Babble uploads
  'application/octet-stream',

  // Images
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',

  // Audio
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/x-wav',

  // Video
  'video/webm',
  'video/mp4',
  'video/quicktime',

  // Documents
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
]);

const ALLOWED_EXTENSIONS = new Set([
  // Encrypted Babble uploads
  '.babble',

  // Images
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',

  // Audio
  '.webm',
  '.ogg',
  '.mp3',
  '.m4a',
  '.wav',

  // Video
  '.mp4',
  '.mov',

  // Documents
  '.pdf',
  '.txt',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.zip',
]);

const MIME_TYPES_BY_EXTENSION = new Map<string, readonly string[]>([
  ['.babble', ['application/octet-stream']],
  ['.jpg', ['image/jpeg']],
  ['.jpeg', ['image/jpeg']],
  ['.png', ['image/png']],
  ['.webp', ['image/webp']],
  ['.gif', ['image/gif']],
  ['.webm', ['audio/webm', 'video/webm']],
  ['.ogg', ['audio/ogg']],
  ['.mp3', ['audio/mpeg']],
  ['.m4a', ['audio/mp4', 'video/mp4']],
  ['.wav', ['audio/wav', 'audio/x-wav']],
  ['.mp4', ['video/mp4', 'audio/mp4']],
  ['.mov', ['video/quicktime']],
  ['.pdf', ['application/pdf']],
  ['.txt', ['text/plain']],
  ['.doc', ['application/msword']],
  [
    '.docx',
    ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ],
  ['.xls', ['application/vnd.ms-excel']],
  [
    '.xlsx',
    ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ],
  ['.ppt', ['application/vnd.ms-powerpoint']],
  [
    '.pptx',
    [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
  ],
  ['.zip', ['application/zip']],
]);

@Injectable()
export class MediaStorageService {
  private readonly uploadRoot = join(
    process.cwd(),
    'private-uploads',
    'messages',
  );

  private readonly storyUploadRoot = join(
    process.cwd(),
    'private-uploads',
    'stories',
  );

  private readonly publicBaseUrl = (
    process.env.MEDIA_MESSAGE_BASE_URL ?? 'http://localhost:4000/media/messages'
  ).replace(/\/+$/, '');

  private readonly storyPublicBaseUrl = (
    process.env.MEDIA_STORY_BASE_URL ?? 'http://localhost:4000/media/stories'
  ).replace(/\/+$/, '');

  private readonly maxFileSizeBytes =
    Number(process.env.MAX_UPLOAD_MB ?? DEFAULT_MAX_FILE_SIZE_MB) * 1024 * 1024;

  private readonly maxStoryFileSizeBytes =
    Number(process.env.MAX_STORY_IMAGE_MB ?? DEFAULT_MAX_STORY_IMAGE_SIZE_MB) *
    1024 *
    1024;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
  ) {}

  async storeMessageFile(file: UploadedMediaFile): Promise<StoredMediaFile> {
    this.validateFile(file);

    const originalExtension = extname(file.originalname).toLowerCase();
    const normalizedMimeType = this.resolveMimeType(
      file.mimetype,
      originalExtension,
    );
    const messageType = this.getMessageType(normalizedMimeType);
    const isImage = messageType === 'image';
    const shouldOptimizeImage = isImage && normalizedMimeType !== 'image/gif';

    const storageKey = shouldOptimizeImage
      ? `${randomUUID()}.webp`
      : `${randomUUID()}${originalExtension}`;

    const storedPath = this.resolveStoredFilePath(this.uploadRoot, storageKey);

    await mkdir(this.uploadRoot, { recursive: true });

    if (shouldOptimizeImage) {
      await this.optimizeAndSaveImage(file.buffer, storedPath);
    } else {
      await writeFile(storedPath, file.buffer);
    }

    const storedFileStat = await stat(storedPath);

    return {
      url: `${this.publicBaseUrl}/${storageKey}`,
      storageKey,
      fileName: file.originalname,
      mimeType: shouldOptimizeImage ? 'image/webp' : normalizedMimeType,
      size: storedFileStat.size,
      messageType,
    };
  }

  async storeStoryImage(file: UploadedMediaFile): Promise<StoredStoryFile> {
    this.validateStoryImage(file);

    const storageKey = `${randomUUID()}.webp`;
    const storedPath = this.resolveStoredFilePath(
      this.storyUploadRoot,
      storageKey,
    );

    await mkdir(this.storyUploadRoot, { recursive: true });
    await this.optimizeAndSaveImage(file.buffer, storedPath);
    const storedFileStat = await stat(storedPath);

    return {
      url: `${this.storyPublicBaseUrl}/${storageKey}`,
      storageKey,
      fileName: file.originalname,
      mimeType: 'image/webp',
      size: storedFileStat.size,
      mediaType: 'image',
    };
  }

  async deleteMessageFileBestEffort(storageKey: string) {
    await this.deleteStoredFileBestEffort(this.uploadRoot, storageKey);
  }

  async deleteStoryFileBestEffort(storageKey: string) {
    await this.deleteStoredFileBestEffort(this.storyUploadRoot, storageKey);
  }

  async getMessageMediaForUser(storageKey: string, userId: string) {
    if (!this.isSafeStorageKey(storageKey)) {
      throw new BadRequestException('Invalid media key.');
    }

    const message = await this.prisma.message.findFirst({
      where: {
        mediaStorageKey: storageKey,
        isDeleted: false,
      },
      select: {
        chatId: true,
        fileName: true,
        mediaMimeType: true,
        mediaSize: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Media not found.');
    }

    await this.chatsService.assertUserIsChatMember(message.chatId, userId);

    const filePath = this.resolveStoredFilePath(this.uploadRoot, storageKey);

    let fileStat;

    try {
      fileStat = await stat(filePath);
    } catch {
      throw new NotFoundException('Media file not found.');
    }

    return {
      stream: createReadStream(filePath),
      fileName: message.fileName ?? storageKey,
      mimeType: message.mediaMimeType ?? 'application/octet-stream',
      size: fileStat.size,
    };
  }

  async getStoryMediaForUser(storageKey: string, userId: string) {
    if (!this.isSafeStorageKey(storageKey)) {
      throw new BadRequestException('Invalid media key.');
    }

    const now = new Date();
    const story = await this.prisma.story.findFirst({
      where: {
        mediaStorageKey: storageKey,
        deletedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      select: {
        ownerId: true,
        fileName: true,
        mimeType: true,
        size: true,
      },
    });

    if (!story) {
      throw new NotFoundException('Story media not found.');
    }

    await this.assertCanAccessStoryOwner(story.ownerId, userId);

    const filePath = this.resolveStoredFilePath(
      this.storyUploadRoot,
      storageKey,
    );

    let fileStat;

    try {
      fileStat = await stat(filePath);
    } catch {
      throw new NotFoundException('Story media file not found.');
    }

    return {
      stream: createReadStream(filePath),
      fileName: story.fileName ?? storageKey,
      mimeType: story.mimeType ?? 'image/webp',
      size: fileStat.size,
    };
  }

  private validateFile(file: UploadedMediaFile) {
    if (!file) {
      throw new BadRequestException('File is required.');
    }

    if (!file.buffer) {
      throw new BadRequestException('File buffer is missing.');
    }

    if (!file.originalname) {
      throw new BadRequestException('File name is required.');
    }

    if (file.size > this.maxFileSizeBytes) {
      throw new BadRequestException(
        `File is too large. Maximum size is ${
          process.env.MAX_UPLOAD_MB ?? DEFAULT_MAX_FILE_SIZE_MB
        }MB.`,
      );
    }

    const extension = extname(file.originalname).toLowerCase();

    const normalizedMimeType = this.resolveMimeType(file.mimetype, extension);

    if (!normalizedMimeType) {
      throw new BadRequestException('File type is required.');
    }

    if (!ALLOWED_MIME_TYPES.has(normalizedMimeType)) {
      throw new BadRequestException('This file type is not allowed.');
    }

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new BadRequestException('This file extension is not allowed.');
    }

    if (
      !this.isMimeTypeCompatibleWithExtension(normalizedMimeType, extension)
    ) {
      throw new BadRequestException(
        'File type does not match the file extension.',
      );
    }

    if (normalizedMimeType === 'image/gif' && !this.hasGifHeader(file.buffer)) {
      throw new BadRequestException('GIF file is invalid.');
    }
  }

  private validateStoryImage(file: UploadedMediaFile) {
    if (!file) {
      throw new BadRequestException('Image is required.');
    }

    if (!file.buffer) {
      throw new BadRequestException('Image buffer is missing.');
    }

    if (!file.originalname) {
      throw new BadRequestException('Image name is required.');
    }

    const normalizedMimeType = this.normalizeMimeType(file.mimetype);

    if (!normalizedMimeType) {
      throw new BadRequestException('Image type is required.');
    }

    if (file.size > this.maxStoryFileSizeBytes) {
      throw new BadRequestException(
        `Story image is too large. Maximum size is ${
          process.env.MAX_STORY_IMAGE_MB ?? DEFAULT_MAX_STORY_IMAGE_SIZE_MB
        }MB.`,
      );
    }

    const extension = extname(file.originalname).toLowerCase();
    const allowedStoryMimeTypes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
    const allowedStoryExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);

    if (!allowedStoryMimeTypes.has(normalizedMimeType)) {
      throw new BadRequestException(
        'Only jpg, png, and webp stories are supported.',
      );
    }

    if (!allowedStoryExtensions.has(extension)) {
      throw new BadRequestException(
        'Only jpg, png, and webp stories are supported.',
      );
    }

    if (
      !this.isMimeTypeCompatibleWithExtension(normalizedMimeType, extension)
    ) {
      throw new BadRequestException(
        'Image type does not match the file extension.',
      );
    }
  }

  private getMessageType(
    mimeType: string,
  ): 'image' | 'audio' | 'video' | 'file' {
    const normalizedMimeType = this.normalizeMimeType(mimeType);

    if (normalizedMimeType.startsWith('image/')) {
      return 'image';
    }

    if (normalizedMimeType.startsWith('audio/')) {
      return 'audio';
    }

    if (normalizedMimeType.startsWith('video/')) {
      return 'video';
    }

    return 'file';
  }

  private normalizeMimeType(mimeType?: string | null): string {
    return mimeType?.split(';')[0]?.trim().toLowerCase() ?? '';
  }

  private resolveMimeType(
    mimeType: string | undefined,
    extension: string,
  ): string {
    const normalizedMimeType = this.normalizeMimeType(mimeType);
    const inferredMimeType = this.getPreferredMimeTypeForExtension(extension);

    if (
      (!normalizedMimeType ||
        normalizedMimeType === 'application/octet-stream') &&
      inferredMimeType
    ) {
      return inferredMimeType;
    }

    return normalizedMimeType;
  }

  private isSafeStorageKey(storageKey: string) {
    if (!/^[a-f0-9-]+\.[a-z0-9]+$/i.test(storageKey)) {
      return false;
    }

    return ALLOWED_EXTENSIONS.has(extname(storageKey).toLowerCase());
  }

  private getPreferredMimeTypeForExtension(
    extension: string,
  ): string | undefined {
    const mimeTypes = MIME_TYPES_BY_EXTENSION.get(extension);

    if (!mimeTypes) {
      return undefined;
    }

    return mimeTypes[0];
  }

  private isMimeTypeCompatibleWithExtension(
    mimeType: string,
    extension: string,
  ) {
    const mimeTypes = MIME_TYPES_BY_EXTENSION.get(extension);

    if (!mimeTypes) {
      return false;
    }

    return mimeTypes.includes(mimeType);
  }

  private hasGifHeader(buffer: Buffer) {
    if (buffer.length < 6) {
      return false;
    }

    const header = buffer.subarray(0, 6).toString('ascii');

    return header === 'GIF87a' || header === 'GIF89a';
  }

  private resolveStoredFilePath(root: string, storageKey: string) {
    if (!this.isSafeStorageKey(storageKey)) {
      throw new BadRequestException('Invalid media key.');
    }

    const filePath = resolveInsideRoot(root, storageKey);

    if (!filePath) {
      throw new BadRequestException('Invalid media key.');
    }

    return filePath;
  }

  private async deleteStoredFileBestEffort(root: string, storageKey: string) {
    let filePath: string;

    try {
      filePath = this.resolveStoredFilePath(root, storageKey);
    } catch {
      return;
    }

    try {
      await unlink(filePath);
    } catch (error) {
      const fileError = error as NodeJS.ErrnoException;

      if (fileError.code !== 'ENOENT') {
        console.error('Could not delete orphaned media file:', error);
      }
    }
  }

  private async assertCanAccessStoryOwner(ownerId: string, userId: string) {
    if (ownerId === userId) {
      return;
    }

    const sharedChat = await this.prisma.chatMember.findFirst({
      where: {
        userId,
        chat: {
          members: {
            some: {
              userId: ownerId,
            },
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (!sharedChat) {
      throw new NotFoundException('Story media not found.');
    }
  }

  private async optimizeAndSaveImage(buffer: Buffer, outputPath: string) {
    await sharp(buffer)
      .rotate()
      .resize({
        width: Number(process.env.IMAGE_MAX_WIDTH ?? 1600),
        height: Number(process.env.IMAGE_MAX_HEIGHT ?? 1600),
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: Number(process.env.IMAGE_QUALITY ?? 82),
      })
      .toFile(outputPath);
  }
}
