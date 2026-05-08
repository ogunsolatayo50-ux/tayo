import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProfilePhotoPrivacyService } from './profile-photo-privacy.service';
import { UsersService } from './users.service';

function createService() {
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const findFirst = jest.fn();
  const update = jest.fn();
  const chatMemberFindMany = jest.fn().mockResolvedValue([]);

  const prisma = {
    chatMember: {
      findMany: chatMemberFindMany,
    },
    user: {
      findFirst,
      findMany,
      findUnique,
      update,
    },
  } as unknown as PrismaService;

  const service = new UsersService(
    prisma,
    new ProfilePhotoPrivacyService(prisma),
  );

  return {
    chatMemberFindMany,
    findFirst,
    findMany,
    findUnique,
    service,
    update,
  };
}

describe('UsersService discovery', () => {
  it('returns paginated safe user search results without internal fields', async () => {
    const { findMany, service } = createService();

    findMany.mockResolvedValue([
      {
        id: 'user-1',
        fullName: 'Ada Lovelace',
        phoneNumber: '+15550000001',
        username: 'ada',
        bio: null,
        avatarUrl: 'http://localhost:4000/uploads/avatar.webp',
        settings: {
          profilePhotoPrivacy: 'everyone',
        },
      },
      {
        id: 'user-2',
        fullName: 'Grace Hopper',
        phoneNumber: '+15550000002',
        username: 'grace',
        bio: null,
        avatarUrl: null,
        settings: {
          profilePhotoPrivacy: 'everyone',
        },
      },
    ]);

    await expect(
      service.findAll({ viewerUserId: 'viewer-1', query: 'ada', limit: '1' }),
    ).resolves.toEqual({
      users: [
        {
          id: 'user-1',
          fullName: 'Ada Lovelace',
          phoneNumber: '+15550000001',
          username: 'ada',
          bio: null,
          avatarUrl: 'http://localhost:4000/uploads/avatar.webp',
        },
      ],
      nextCursor: 'user-1',
      hasMore: true,
    });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { fullName: { contains: 'ada', mode: 'insensitive' } },
          { phoneNumber: { contains: 'ada' } },
          { username: { contains: 'ada', mode: 'insensitive' } },
        ],
      },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        username: true,
        bio: true,
        avatarUrl: true,
        settings: {
          select: {
            profilePhotoPrivacy: true,
          },
        },
      },
      take: 2,
    });
  });

  it('filters discovery avatars by profile photo privacy', async () => {
    const { chatMemberFindMany, findMany, service } = createService();

    findMany.mockResolvedValue([
      {
        id: 'user-everyone',
        fullName: 'Everyone User',
        phoneNumber: '+15550000001',
        username: null,
        bio: null,
        avatarUrl: 'http://localhost:4000/uploads/everyone.webp',
        settings: {
          profilePhotoPrivacy: 'everyone',
        },
      },
      {
        id: 'user-contact',
        fullName: 'Contact User',
        phoneNumber: '+15550000002',
        username: null,
        bio: null,
        avatarUrl: 'http://localhost:4000/uploads/contact.webp',
        settings: {
          profilePhotoPrivacy: 'contacts',
        },
      },
      {
        id: 'user-stranger',
        fullName: 'Stranger User',
        phoneNumber: '+15550000003',
        username: null,
        bio: null,
        avatarUrl: 'http://localhost:4000/uploads/stranger.webp',
        settings: {
          profilePhotoPrivacy: 'contacts',
        },
      },
      {
        id: 'user-nobody',
        fullName: 'Nobody User',
        phoneNumber: '+15550000004',
        username: null,
        bio: null,
        avatarUrl: 'http://localhost:4000/uploads/nobody.webp',
        settings: {
          profilePhotoPrivacy: 'nobody',
        },
      },
      {
        id: 'viewer-1',
        fullName: 'Viewer User',
        phoneNumber: '+15550000005',
        username: null,
        bio: null,
        avatarUrl: 'http://localhost:4000/uploads/self.webp',
        settings: {
          profilePhotoPrivacy: 'nobody',
        },
      },
    ]);
    chatMemberFindMany.mockResolvedValue([
      {
        chat: {
          members: [{ userId: 'user-contact' }],
        },
      },
    ]);

    await expect(
      service.findAll({ viewerUserId: 'viewer-1', limit: '10' }),
    ).resolves.toMatchObject({
      users: [
        {
          id: 'user-everyone',
          avatarUrl: 'http://localhost:4000/uploads/everyone.webp',
        },
        {
          id: 'user-contact',
          avatarUrl: 'http://localhost:4000/uploads/contact.webp',
        },
        { id: 'user-stranger', avatarUrl: null },
        { id: 'user-nobody', avatarUrl: null },
        {
          id: 'viewer-1',
          avatarUrl: 'http://localhost:4000/uploads/self.webp',
        },
      ],
    });
  });

  it('looks up users by phone with the same safe discovery shape', async () => {
    const { findUnique, service } = createService();

    findUnique.mockResolvedValue({
      id: 'user-1',
      fullName: 'Ada Lovelace',
      phoneNumber: '+15550000001',
      username: 'ada',
      bio: null,
      avatarUrl: null,
      settings: {
        profilePhotoPrivacy: 'everyone',
      },
    });

    await expect(
      service.findByPhone('+15550000001', 'viewer-1'),
    ).resolves.toEqual({
      id: 'user-1',
      fullName: 'Ada Lovelace',
      phoneNumber: '+15550000001',
      username: 'ada',
      bio: null,
      avatarUrl: null,
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: { phoneNumber: '+15550000001' },
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        username: true,
        bio: true,
        avatarUrl: true,
        settings: {
          select: {
            profilePhotoPrivacy: true,
          },
        },
      },
    });
  });

  it('hides phone lookup avatars from non-contact viewers', async () => {
    const { findUnique, service } = createService();

    findUnique.mockResolvedValue({
      id: 'user-1',
      fullName: 'Ada Lovelace',
      phoneNumber: '+15550000001',
      username: 'ada',
      bio: null,
      avatarUrl: 'http://localhost:4000/uploads/avatar.webp',
      settings: {
        profilePhotoPrivacy: 'contacts',
      },
    });

    await expect(
      service.findByPhone('+15550000001', 'viewer-1'),
    ).resolves.toEqual({
      id: 'user-1',
      fullName: 'Ada Lovelace',
      phoneNumber: '+15550000001',
      username: 'ada',
      bio: null,
      avatarUrl: null,
    });
  });

  it('throws not found for missing phone lookups', async () => {
    const { findUnique, service } = createService();

    findUnique.mockResolvedValue(null);

    await expect(
      service.findByPhone('+15550000001', 'viewer-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects phone number changes until verification exists', async () => {
    const { findFirst, service, update } = createService();

    await expect(
      service.updateMyProfile('user-1', {
        phoneNumber: '+15550000002',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
