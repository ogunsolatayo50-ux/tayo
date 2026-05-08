import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from './users.service';

function createService() {
  const findMany = jest.fn();
  const findUnique = jest.fn();

  const prisma = {
    user: {
      findMany,
      findUnique,
    },
  } as unknown as PrismaService;

  const service = new UsersService(prisma);

  return {
    findMany,
    findUnique,
    service,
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
      },
      {
        id: 'user-2',
        fullName: 'Grace Hopper',
        phoneNumber: '+15550000002',
        username: 'grace',
        bio: null,
        avatarUrl: null,
      },
    ]);

    await expect(
      service.findAll({ query: 'ada', limit: '1' }),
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
      },
      take: 2,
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
    });

    await expect(service.findByPhone('+15550000001')).resolves.toEqual({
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
      },
    });
  });

  it('throws not found for missing phone lookups', async () => {
    const { findUnique, service } = createService();

    findUnique.mockResolvedValue(null);

    await expect(service.findByPhone('+15550000001')).rejects.toThrow(
      NotFoundException,
    );
  });
});
