import { Test, TestingModule } from '@nestjs/testing';
import { ContactsService } from './contacts.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const mockPrisma = {
  user: { findMany: jest.fn() },
  contact: {
    upsert: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  $transaction: jest.fn(),
};

const mockAudit = { log: jest.fn() };
const anyObject = expect.any(Object) as unknown;
const anyDate = expect.any(Date) as unknown;

describe('ContactsService', () => {
  let service: ContactsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContactsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<ContactsService>(ContactsService);
    jest.clearAllMocks();
  });

  describe('syncContacts', () => {
    it('finds matching Babble users and upserts contacts', async () => {
      const ownerId = 'owner-123';
      const contacts = [
        { name: 'Alice', phoneNumber: '+1234567890' },
        { name: 'Bob', phoneNumber: '+0987654321' },
      ];
      const babbleUsers = [
        {
          id: 'user-1',
          phoneNumber: '+1234567890',
          fullName: 'Alice',
          avatarUrl: null,
          username: null,
        },
      ];

      mockPrisma.user.findMany.mockResolvedValue(babbleUsers);
      mockPrisma.$transaction.mockResolvedValue([]);
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockAudit.log.mockResolvedValue(undefined);

      const result = await service.syncContacts(ownerId, contacts);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: { phoneNumber: { in: ['+1234567890', '+0987654321'] } },
        select: anyObject,
      });
      expect(result.total).toBe(2);
      expect(result.onBabble).toBe(1);
      expect(mockAudit.log).toHaveBeenCalledWith(ownerId, 'contacts.sync', {
        count: 2,
      });
    });

    it('strips whitespace from phone numbers', async () => {
      const ownerId = 'owner-123';
      const contacts = [{ name: 'Test', phoneNumber: '+1 234 567 8900' }];

      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.$transaction.mockResolvedValue([]);
      mockPrisma.contact.findMany.mockResolvedValue([]);
      mockAudit.log.mockResolvedValue(undefined);

      await service.syncContacts(ownerId, contacts);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: { phoneNumber: { in: ['+12345678900'] } },
        select: anyObject,
      });
    });
  });

  describe('getContacts', () => {
    it('returns contacts ordered by name', async () => {
      const ownerId = 'owner-123';
      const mockContacts = [{ id: '1', name: 'Alice', phoneNumber: '+1' }];
      mockPrisma.contact.findMany.mockResolvedValue(mockContacts);

      const result = await service.getContacts(ownerId);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: { ownerId },
        include: anyObject,
        orderBy: { name: 'asc' },
      });
      expect(result).toEqual(mockContacts);
    });
  });

  describe('inviteContact', () => {
    it('returns error if contact not found', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null);
      const result = await service.inviteContact('owner', 'bad-id');
      expect(result).toEqual({ error: 'Contact not found' });
    });

    it('marks contact as pending and logs invite', async () => {
      const ownerId = 'owner-123';
      const contact = {
        id: 'c1',
        ownerId,
        phoneNumber: '+1234567890',
        name: 'Bob',
      };
      mockPrisma.contact.findFirst.mockResolvedValue(contact);
      mockPrisma.contact.update.mockResolvedValue({
        ...contact,
        inviteStatus: 'pending',
      });
      mockAudit.log.mockResolvedValue(undefined);

      const result = await service.inviteContact(ownerId, 'c1');

      expect(mockPrisma.contact.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { inviteStatus: 'pending', invitedAt: anyDate },
      });
      expect(result).toHaveProperty('message');
      expect(mockAudit.log).toHaveBeenCalledWith(
        ownerId,
        'contacts.invite_sent',
        { to: contact.phoneNumber },
      );
    });
  });

  describe('getBabbleContacts', () => {
    it('returns only contacts with a linked Babble user', async () => {
      const ownerId = 'owner-123';
      mockPrisma.contact.findMany.mockResolvedValue([]);

      await service.getBabbleContacts(ownerId);

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ownerId, contactUserId: { not: null } },
        }),
      );
    });
  });
});
