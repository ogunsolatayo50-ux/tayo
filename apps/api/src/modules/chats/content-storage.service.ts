import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type ContentType =
  | 'media'
  | 'files'
  | 'audio'
  | 'links'
  | 'music'
  | 'voice'
  | string;

interface IndexedItem {
  id: string;
  type: string;
  subtype?: string | null;
  fileName?: string | null;
  url?: string | null;
  filePath?: string | null;
  size?: number | null;
  duration?: number | null;
  metadata: Record<string, unknown>;
  indexedText?: string | null;
  createdDate: Date;
  sharedBy?: string | null;
}

@Injectable()
export class ContentStorageService {
  private readonly logger = new Logger(ContentStorageService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Classify and ingest a new message into content objects */
  async ingestMessage(
    chatId: string,
    message: {
      id: string;
      type: string;
      content: string;
      fileName?: string | null;
      mediaMimeType?: string | null;
      mediaStorageKey?: string | null;
      mediaSize?: number | null;
      senderId?: string | null;
    },
  ): Promise<void> {
    const objects: Array<
      Omit<
        Parameters<typeof this.prisma.contentObject.create>[0]['data'],
        'chatId'
      >
    > = [];

    // Extract links from text messages
    if (message.type === 'text') {
      const urlPattern = /https?:\/\/[^\s]+/g;
      const urls = message.content.match(urlPattern) ?? [];
      for (const url of urls) {
        objects.push({
          messageId: message.id,
          type: 'links',
          url,
          indexedText: url,
          sharedBy: message.senderId,
        });
      }
    }

    // Classify file types
    if (
      message.type === 'file' ||
      message.type === 'image' ||
      message.type === 'video' ||
      message.type === 'audio'
    ) {
      const mime = message.mediaMimeType ?? '';
      let type: string;
      if (mime.startsWith('image/') || mime.startsWith('video/'))
        type = 'media';
      else if (mime.startsWith('audio/')) {
        type =
          mime.includes('ogg') || mime.includes('webm') ? 'voice' : 'music';
      } else type = 'files';

      objects.push({
        messageId: message.id,
        type,
        subtype: mime,
        fileName: message.fileName,
        filePath: message.mediaStorageKey,
        size: message.mediaSize,
        indexedText: message.fileName ?? '',
        metadata: { mimeType: mime },
        sharedBy: message.senderId,
      });
    }

    if (objects.length === 0) return;

    await this.prisma.contentObject.createMany({
      data: objects.map((o) => ({ chatId, ...o })),
      skipDuplicates: true,
    });
  }

  async getContent(
    chatId: string,
    type?: ContentType,
    query?: string,
    limit = 100,
    offset = 0,
  ): Promise<IndexedItem[]> {
    const where: any = { chatId };
    if (type) where.type = type;
    if (query) {
      where.OR = [
        { fileName: { contains: query, mode: 'insensitive' } },
        { indexedText: { contains: query, mode: 'insensitive' } },
        { url: { contains: query, mode: 'insensitive' } },
      ];
    }

    const rows = await this.prisma.contentObject.findMany({
      where,
      orderBy: { createdDate: 'desc' },
      take: limit,
      skip: offset,
    });

    return rows.map((r) => ({
      ...r,
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
    }));
  }

  async getCounts(chatId: string): Promise<Record<string, number>> {
    const types = ['media', 'files', 'audio', 'links', 'music', 'voice'];
    const counts = await Promise.all(
      types.map((t) =>
        this.prisma.contentObject
          .count({ where: { chatId, type: t } })
          .then((c) => ({ type: t, count: c })),
      ),
    );
    return Object.fromEntries(counts.map(({ type, count }) => [type, count]));
  }
}
