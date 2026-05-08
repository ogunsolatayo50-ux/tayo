import { PrismaService } from '../../prisma/prisma.service';
import { ChatsService } from '../chats/chats.service';
import { MediaStorageService } from '../media/media-storage.service';
import { ProfilePhotoPrivacyService } from '../users/profile-photo-privacy.service';
import { MessagesGateway } from './gateway/messages.gateway';
import { MessagesService } from './messages.service';

type MessageUpdateArg = {
  where: {
    id: string;
  };
  data: {
    isDeleted: boolean;
    deletedAt: Date;
    deletedById: string;
    content: string;
    fileName: string | null;
    mediaStorageKey: string | null;
    mediaMimeType: string | null;
    mediaSize: number | null;
  };
  include: unknown;
};

function createService() {
  const dbError = new Error('message create failed');
  const assertUserIsChatMember = jest.fn().mockResolvedValue(undefined);
  const deleteMessageFileBestEffort = jest.fn().mockResolvedValue(undefined);
  const storeMessageFile = jest.fn().mockResolvedValue({
    url: 'http://localhost:4000/media/messages/file-1.webp',
    storageKey: 'file-1.webp',
    fileName: 'photo.png',
    mimeType: 'image/webp',
    size: 123,
    messageType: 'image',
  });

  const prisma = {
    message: {
      create: jest.fn().mockRejectedValue(dbError),
    },
  } as unknown as PrismaService;

  const chatsService = {
    assertUserIsChatMember,
  } as unknown as ChatsService;

  const messagesGateway = {
    emitNewMessage: jest.fn(),
  } as unknown as MessagesGateway;

  const mediaStorageService = {
    deleteMessageFileBestEffort,
    storeMessageFile,
  } as unknown as MediaStorageService;

  const service = new MessagesService(
    prisma,
    chatsService,
    messagesGateway,
    mediaStorageService,
    new ProfilePhotoPrivacyService(prisma),
  );

  return {
    dbError,
    deleteMessageFileBestEffort,
    service,
  };
}

function createDeleteService(options?: { cleanupFails?: boolean }) {
  const deleteMessageFileBestEffort = jest.fn<Promise<void>, [string]>();
  const assertUserIsChatMember = jest.fn().mockResolvedValue(undefined);
  const deletedMessage = {
    id: 'message-1',
    chatId: 'chat-1',
    isDeleted: true,
  };

  deleteMessageFileBestEffort.mockImplementation(() => {
    if (options?.cleanupFails) {
      return Promise.reject(new Error('cleanup failed'));
    }

    return Promise.resolve(undefined);
  });

  const messageUpdate = jest
    .fn<Promise<typeof deletedMessage>, [MessageUpdateArg]>()
    .mockResolvedValue(deletedMessage);
  const prisma = {
    chatMember: {
      findMany: jest.fn().mockResolvedValue([{ userId: 'user-1' }]),
    },
    message: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'message-1',
        chatId: 'chat-1',
        senderId: 'user-1',
        isDeleted: false,
        mediaStorageKey: 'file-1.webp',
      }),
      update: messageUpdate,
    },
  } as unknown as PrismaService;

  const chatsService = {
    assertUserIsChatMember,
  } as unknown as ChatsService;

  const messagesGateway = {
    emitMessageUpdatedToUser: jest.fn(),
  } as unknown as MessagesGateway;

  const mediaStorageService = {
    deleteMessageFileBestEffort,
  } as unknown as MediaStorageService;

  const service = new MessagesService(
    prisma,
    chatsService,
    messagesGateway,
    mediaStorageService,
    new ProfilePhotoPrivacyService(prisma),
  );

  return {
    deletedMessage,
    deleteMessageFileBestEffort,
    messageUpdate,
    service,
  };
}

describe('MessagesService', () => {
  it('deletes a newly stored file best-effort when file message row creation fails', async () => {
    const { dbError, deleteMessageFileBestEffort, service } = createService();

    await expect(
      service.createFileMessage({
        chatId: 'chat-1',
        sender: 'Alice',
        senderId: 'user-1',
        file: {
          originalname: 'photo.png',
          mimetype: 'image/png',
          size: 123,
          buffer: Buffer.from('image'),
        },
      }),
    ).rejects.toBe(dbError);

    expect(deleteMessageFileBestEffort).toHaveBeenCalledWith('file-1.webp');
  });

  it('preserves the original DB error if message media cleanup fails', async () => {
    const { dbError, deleteMessageFileBestEffort, service } = createService();
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    deleteMessageFileBestEffort.mockRejectedValueOnce(
      new Error('cleanup failed'),
    );

    await expect(
      service.createFileMessage({
        chatId: 'chat-1',
        sender: 'Alice',
        senderId: 'user-1',
        file: {
          originalname: 'photo.png',
          mimetype: 'image/png',
          size: 123,
          buffer: Buffer.from('image'),
        },
      }),
    ).rejects.toBe(dbError);

    consoleError.mockRestore();
  });

  it('deletes media file best-effort after a media message is marked deleted', async () => {
    const {
      deletedMessage,
      deleteMessageFileBestEffort,
      messageUpdate,
      service,
    } = createDeleteService();

    await expect(
      service.deleteMessage({
        messageId: 'message-1',
        currentUserId: 'user-1',
      }),
    ).resolves.toBe(deletedMessage);

    const updateArg = messageUpdate.mock.calls[0][0];

    expect(updateArg.data).toMatchObject({
      isDeleted: true,
      content: '',
      fileName: null,
      mediaStorageKey: null,
      mediaMimeType: null,
      mediaSize: null,
    });
    expect(deleteMessageFileBestEffort).toHaveBeenCalledWith('file-1.webp');
    expect(messageUpdate.mock.invocationCallOrder[0]).toBeLessThan(
      deleteMessageFileBestEffort.mock.invocationCallOrder[0],
    );
  });

  it('preserves deleted message response if deleted media cleanup fails', async () => {
    const { deletedMessage, deleteMessageFileBestEffort, service } =
      createDeleteService({
        cleanupFails: true,
      });
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await expect(
      service.deleteMessage({
        messageId: 'message-1',
        currentUserId: 'user-1',
      }),
    ).resolves.toBe(deletedMessage);

    expect(deleteMessageFileBestEffort).toHaveBeenCalledWith('file-1.webp');
    expect(consoleError).toHaveBeenCalledWith(
      'Could not clean up deleted message media:',
      expect.any(Error),
    );
    consoleError.mockRestore();
  });

  it('filters reaction user avatars for paginated message payloads', async () => {
    const assertUserIsChatMember = jest.fn().mockResolvedValue(undefined);
    const chatMemberFindMany = jest.fn().mockResolvedValue([
      {
        chat: {
          members: [{ userId: 'user-contact' }],
        },
      },
    ]);
    const prisma = {
      chatMember: {
        findMany: chatMemberFindMany,
      },
      message: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'message-1',
            chatId: 'chat-1',
            content: 'Hello',
            reactions: [
              {
                id: 'reaction-contact',
                userId: 'user-contact',
                emoji: '👍',
                user: {
                  id: 'user-contact',
                  fullName: 'Contact User',
                  avatarUrl: 'http://localhost:4000/uploads/contact.webp',
                  settings: {
                    profilePhotoPrivacy: 'contacts',
                  },
                },
              },
              {
                id: 'reaction-nobody',
                userId: 'user-nobody',
                emoji: '❤️',
                user: {
                  id: 'user-nobody',
                  fullName: 'Nobody User',
                  avatarUrl: 'http://localhost:4000/uploads/nobody.webp',
                  settings: {
                    profilePhotoPrivacy: 'nobody',
                  },
                },
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaService;
    const service = new MessagesService(
      prisma,
      { assertUserIsChatMember } as unknown as ChatsService,
      {} as unknown as MessagesGateway,
      {} as unknown as MediaStorageService,
      new ProfilePhotoPrivacyService(prisma),
    );

    const result = await service.findByChatPaginated({
      chatId: 'chat-1',
      currentUserId: 'viewer-1',
    });

    expect(result.messages[0].reactions).toMatchObject([
      {
        user: {
          id: 'user-contact',
          avatarUrl: 'http://localhost:4000/uploads/contact.webp',
        },
      },
      {
        user: {
          id: 'user-nobody',
          avatarUrl: null,
        },
      },
    ]);
    result.messages[0].reactions?.forEach((reaction) => {
      expect(reaction.user).not.toHaveProperty('settings');
    });
  });
});
