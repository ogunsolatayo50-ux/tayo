import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import { mkdir, stat, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import sharp from 'sharp';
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

const DEFAULT_MAX_FILE_SIZE_MB = 100;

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
  '.zip',
]);

@Injectable()
export class MediaStorageService {
  private readonly uploadRoot = join(
    process.cwd(),
    'private-uploads',
    'messages',
  );

  private readonly publicBaseUrl =
    process.env.MEDIA_MESSAGE_BASE_URL ??
    'http://localhost:4000/media/messages';

  private readonly maxFileSizeBytes =
    Number(process.env.MAX_UPLOAD_MB ?? DEFAULT_MAX_FILE_SIZE_MB) * 1024 * 1024;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
  ) {}

  async storeMessageFile(file: UploadedMediaFile): Promise<StoredMediaFile> {
    this.validateFile(file);

    const originalExtension = extname(file.originalname).toLowerCase();
    const messageType = this.getMessageType(file.mimetype);
    const isImage = messageType === 'image';
    const shouldOptimizeImage = isImage && file.mimetype !== 'image/gif';

    const storageKey = shouldOptimizeImage
      ? `${randomUUID()}.webp`
      : `${randomUUID()}${originalExtension}`;

    const storedPath = join(this.uploadRoot, storageKey);

    await mkdir(this.uploadRoot, { recursive: true });

    if (shouldOptimizeImage) {
      await this.optimizeAndSaveImage(file.buffer, storedPath);
    } else {
      await writeFile(storedPath, file.buffer);
    }

    return {
      url: `${this.publicBaseUrl}/${storageKey}`,
      storageKey,
      fileName: file.originalname,
      mimeType: shouldOptimizeImage ? 'image/webp' : file.mimetype,
      size: file.size,
      messageType,
    };
  }

  async getMessageMediaForUser(storageKey: string, userId: string) {
    if (!this.isSafeStorageKey(storageKey)) {
      throw new BadRequestException('Invalid media key.');
    }

    const message = await this.prisma.message.findFirst({
      where: {
        mediaStorageKey: storageKey,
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

    const filePath = join(this.uploadRoot, storageKey);

    try {
      await stat(filePath);
    } catch {
      throw new NotFoundException('Media file not found.');
    }

    return {
      stream: createReadStream(filePath),
      fileName: message.fileName ?? storageKey,
      mimeType: message.mediaMimeType ?? 'application/octet-stream',
      size: message.mediaSize ?? undefined,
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

    if (!file.mimetype) {
      throw new BadRequestException('File type is required.');
    }

    if (file.size > this.maxFileSizeBytes) {
      throw new BadRequestException(
        `File is too large. Maximum size is ${
          process.env.MAX_UPLOAD_MB ?? DEFAULT_MAX_FILE_SIZE_MB
        }MB.`,
      );
    }

    const extension = extname(file.originalname).toLowerCase();

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('This file type is not allowed.');
    }

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new BadRequestException('This file extension is not allowed.');
    }
  }

  private getMessageType(
    mimeType: string,
  ): 'image' | 'audio' | 'video' | 'file' {
    if (mimeType.startsWith('image/')) {
      return 'image';
    }

    if (mimeType.startsWith('audio/')) {
      return 'audio';
    }

    if (mimeType.startsWith('video/')) {
      return 'video';
    }

    return 'file';
  }

  private isSafeStorageKey(storageKey: string) {
    return /^[a-f0-9-]+\.[a-z0-9]+$/i.test(storageKey);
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
