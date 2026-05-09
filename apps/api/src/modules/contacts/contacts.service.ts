import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface ContactInput {
  name: string;
  phoneNumber: string;
  email?: string;
}

@Injectable()
export class ContactsService {
  private readonly logger = new Logger(ContactsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Sync a batch of phone contacts — match against Babble users */
  async syncContacts(ownerId: string, contacts: ContactInput[]) {
    const phoneNumbers = contacts.map((c) => c.phoneNumber.replace(/\s/g, ''));

    // Find which contacts are Babble users
    const babbleUsers = await this.prisma.user.findMany({
      where: { phoneNumber: { in: phoneNumbers } },
      select: {
        id: true,
        phoneNumber: true,
        fullName: true,
        avatarUrl: true,
        username: true,
      },
    });

    const babbleMap = new Map(babbleUsers.map((u) => [u.phoneNumber, u]));

    // Upsert all contacts
    const upserts = contacts.map((c) => {
      const normalized = c.phoneNumber.replace(/\s/g, '');
      const babbleUser = babbleMap.get(normalized);
      return this.prisma.contact.upsert({
        where: { ownerId_phoneNumber: { ownerId, phoneNumber: normalized } },
        create: {
          ownerId,
          contactUserId: babbleUser?.id ?? null,
          name: c.name,
          phoneNumber: normalized,
          email: c.email,
          syncedAt: new Date(),
        },
        update: {
          contactUserId: babbleUser?.id ?? null,
          name: c.name,
          email: c.email,
          syncedAt: new Date(),
        },
      });
    });

    await this.prisma.$transaction(upserts);

    await this.audit.log(ownerId, 'contacts.sync', { count: contacts.length });

    return {
      total: contacts.length,
      onBabble: babbleUsers.length,
      contacts: await this.getContacts(ownerId),
    };
  }

  async getContacts(ownerId: string) {
    return this.prisma.contact.findMany({
      where: { ownerId },
      include: {
        contactUser: {
          select: { id: true, fullName: true, avatarUrl: true, username: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async inviteContact(ownerId: string, contactId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: contactId, ownerId },
    });
    if (!contact) return { error: 'Contact not found' };

    await this.prisma.contact.update({
      where: { id: contactId },
      data: { inviteStatus: 'pending', invitedAt: new Date() },
    });

    // In production: send SMS/email via Twilio / SendGrid
    this.logger.log(`Invite sent to ${contact.phoneNumber}`);
    await this.audit.log(ownerId, 'contacts.invite_sent', {
      to: contact.phoneNumber,
    });

    return { message: `Invite sent to ${contact.name}` };
  }

  async getBabbleContacts(ownerId: string) {
    return this.prisma.contact.findMany({
      where: { ownerId, contactUserId: { not: null } },
      include: {
        contactUser: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            username: true,
            settings: { select: { statusType: true, statusEmoji: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }
}
