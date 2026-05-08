import { PrismaService } from '../../prisma/prisma.service';
import { ProfilePhotoPrivacyService } from '../users/profile-photo-privacy.service';
import { ChatsService } from './chats.service';

function createService() {
  const chatFindFirst = jest.fn();
  const chatMemberFindMany = jest.fn().mockResolvedValue([]);

  const prisma = {
    chat: {
      findFirst: chatFindFirst,
    },
    chatMember: {
      findMany: chatMemberFindMany,
    },
  } as unknown as PrismaService;

  const service = new ChatsService(
    prisma,
    new ProfilePhotoPrivacyService(prisma),
  );

  return {
    chatFindFirst,
    chatMemberFindMany,
    service,
  };
}

describe('ChatsService profile photo privacy', () => {
  it('filters chat member avatars for the current viewer', async () => {
    const { chatFindFirst, chatMemberFindMany, service } = createService();

    chatFindFirst.mockResolvedValue({
      id: 'chat-1',
      name: 'Chat',
      isGroup: true,
      members: [
        {
          id: 'member-viewer',
          userId: 'viewer-1',
          user: {
            id: 'viewer-1',
            fullName: 'Viewer User',
            phoneNumber: '+15550000001',
            avatarUrl: 'http://localhost:4000/uploads/viewer.webp',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            settings: {
              profilePhotoPrivacy: 'nobody',
            },
          },
        },
        {
          id: 'member-contact',
          userId: 'user-contact',
          user: {
            id: 'user-contact',
            fullName: 'Contact User',
            phoneNumber: '+15550000002',
            avatarUrl: 'http://localhost:4000/uploads/contact.webp',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            settings: {
              profilePhotoPrivacy: 'contacts',
            },
          },
        },
        {
          id: 'member-nobody',
          userId: 'user-nobody',
          user: {
            id: 'user-nobody',
            fullName: 'Nobody User',
            phoneNumber: '+15550000003',
            avatarUrl: 'http://localhost:4000/uploads/nobody.webp',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            settings: {
              profilePhotoPrivacy: 'nobody',
            },
          },
        },
      ],
    });
    chatMemberFindMany.mockResolvedValue([
      {
        chat: {
          members: [{ userId: 'user-contact' }],
        },
      },
    ]);

    const result = await service.findOneForUser('chat-1', 'viewer-1');

    expect(result.members.map((member) => member.user)).toMatchObject([
      {
        id: 'viewer-1',
        avatarUrl: 'http://localhost:4000/uploads/viewer.webp',
      },
      {
        id: 'user-contact',
        avatarUrl: 'http://localhost:4000/uploads/contact.webp',
      },
      {
        id: 'user-nobody',
        avatarUrl: null,
      },
    ]);
    result.members.forEach((member) => {
      expect(member.user).not.toHaveProperty('settings');
    });
  });
});
