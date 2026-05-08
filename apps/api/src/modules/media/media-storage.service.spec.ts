import { BadRequestException, NotFoundException } from '@nestjs/common';
import { unlink } from 'fs/promises';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatsService } from '../chats/chats.service';
import { MediaStorageService } from './media-storage.service';

jest.mock('fs/promises', () => {
  const actual =
    jest.requireActual<typeof import('fs/promises')>('fs/promises');

  return {
    ...actual,
    unlink: jest.fn(),
  };
});

function createService() {
  const findFirst = jest.fn().mockResolvedValue(null);
  const assertUserIsChatMember = jest.fn();

  const prisma = {
    message: {
      findFirst,
    },
  } as unknown as PrismaService;

  const chatsService = {
    assertUserIsChatMember,
  } as unknown as ChatsService;

  const service = new MediaStorageService(prisma, chatsService);

  return {
    assertUserIsChatMember,
    findFirst,
    service,
  };
}

function validateStoryImage(
  service: MediaStorageService,
  file: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  },
) {
  const validate = Reflect.get(service, 'validateStoryImage') as (
    input: typeof file,
  ) => void;

  validate.call(service, file);
}

describe('MediaStorageService', () => {
  const unlinkMock = jest.mocked(unlink);

  beforeEach(() => {
    unlinkMock.mockReset();
  });

  it('does not resolve media from deleted message rows', async () => {
    const { assertUserIsChatMember, findFirst, service } = createService();

    await expect(
      service.getMessageMediaForUser(
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp',
        'user-1',
      ),
    ).rejects.toThrow(NotFoundException);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        mediaStorageKey: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp',
        isDeleted: false,
      },
      select: {
        chatId: true,
        fileName: true,
        mediaMimeType: true,
        mediaSize: true,
      },
    });
    expect(assertUserIsChatMember).not.toHaveBeenCalled();
  });

  it.each(['../x.webp', '%2e%2e%2fx.webp', 'nested/x.webp', 'x/../y.webp'])(
    'rejects traversal-like message storage key %s before DB lookup',
    async (storageKey) => {
      const { assertUserIsChatMember, findFirst, service } = createService();

      await expect(
        service.getMessageMediaForUser(storageKey, 'user-1'),
      ).rejects.toThrow(BadRequestException);

      expect(findFirst).not.toHaveBeenCalled();
      expect(assertUserIsChatMember).not.toHaveBeenCalled();
    },
  );

  it.each(['../x.webp', '%2e%2e%2fx.webp', 'nested/x.webp', 'x/../y.webp'])(
    'rejects traversal-like story storage key %s before DB lookup',
    async (storageKey) => {
      const { assertUserIsChatMember, findFirst, service } = createService();

      await expect(
        service.getStoryMediaForUser(storageKey, 'user-1'),
      ).rejects.toThrow(BadRequestException);

      expect(findFirst).not.toHaveBeenCalled();
      expect(assertUserIsChatMember).not.toHaveBeenCalled();
    },
  );

  it('does not unlink traversal-like message storage keys', async () => {
    const { service } = createService();

    await service.deleteMessageFileBestEffort('../x.webp');
    await service.deleteMessageFileBestEffort('%2e%2e%2fx.webp');
    await service.deleteMessageFileBestEffort('nested/x.webp');

    expect(unlinkMock).not.toHaveBeenCalled();
  });

  it('does not unlink traversal-like story storage keys', async () => {
    const { service } = createService();

    await service.deleteStoryFileBestEffort('../x.webp');
    await service.deleteStoryFileBestEffort('%2e%2e%2fx.webp');
    await service.deleteStoryFileBestEffort('nested/x.webp');

    expect(unlinkMock).not.toHaveBeenCalled();
  });

  it('resolves safe message deletes inside the private message upload root', async () => {
    const { service } = createService();

    await service.deleteMessageFileBestEffort(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp',
    );

    expect(unlinkMock).toHaveBeenCalledTimes(1);
    expect(unlinkMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /private-uploads[\\/]+messages[\\/]+aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa\.webp$/,
      ),
    );
  });

  it('resolves safe story deletes inside the private story upload root', async () => {
    const { service } = createService();

    await service.deleteStoryFileBestEffort(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp',
    );

    expect(unlinkMock).toHaveBeenCalledTimes(1);
    expect(unlinkMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /private-uploads[\\/]+stories[\\/]+aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa\.webp$/,
      ),
    );
  });

  it('rejects message uploads when MIME type and extension do not match', async () => {
    const { service } = createService();

    await expect(
      service.storeMessageFile({
        originalname: 'photo.jpg',
        mimetype: 'application/pdf',
        size: 10,
        buffer: Buffer.from('%PDF'),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.storeMessageFile({
        originalname: 'report.pdf',
        mimetype: 'image/jpeg',
        size: 10,
        buffer: Buffer.from([0xff, 0xd8, 0xff]),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects GIF message uploads without a GIF header', async () => {
    const { service } = createService();

    await expect(
      service.storeMessageFile({
        originalname: 'animation.gif',
        mimetype: 'image/gif',
        size: 10,
        buffer: Buffer.from('not-gif'),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it.each([
    ['photo.jpg', 'image/jpeg'],
    ['photo.jpeg', 'image/jpeg'],
    ['photo.png', 'image/png'],
    ['photo.webp', 'image/webp'],
  ])('accepts valid story upload type %s as %s', (originalname, mimetype) => {
    const { service } = createService();

    expect(() =>
      validateStoryImage(service, {
        originalname,
        mimetype,
        size: 10,
        buffer: Buffer.from('image'),
      }),
    ).not.toThrow();
  });

  it.each([
    ['photo.jpg', 'image/png'],
    ['photo.jpeg', 'image/webp'],
    ['photo.png', 'image/jpeg'],
    ['photo.webp', 'image/png'],
  ])(
    'rejects mismatched story upload type %s as %s',
    (originalname, mimetype) => {
      const { service } = createService();

      expect(() =>
        validateStoryImage(service, {
          originalname,
          mimetype,
          size: 10,
          buffer: Buffer.from('image'),
        }),
      ).toThrow(BadRequestException);
    },
  );
});
