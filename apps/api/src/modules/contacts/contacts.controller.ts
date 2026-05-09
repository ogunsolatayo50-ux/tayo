import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Request as RequestDecorator,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../common/types/authenticated-request';
import { ContactsService, ContactInput } from './contacts.service';
import { Throttle } from '@nestjs/throttler';

@Controller('contacts')
@UseGuards(JwtAuthGuard)
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  getContacts(@RequestDecorator() req: AuthenticatedRequest) {
    return this.contactsService.getContacts(req.user.sub);
  }

  @Get('babble')
  getBabbleContacts(@RequestDecorator() req: AuthenticatedRequest) {
    return this.contactsService.getBabbleContacts(req.user.sub);
  }

  @Post('sync')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  syncContacts(
    @Body() body: { contacts: ContactInput[] },
    @RequestDecorator() req: AuthenticatedRequest,
  ) {
    return this.contactsService.syncContacts(req.user.sub, body.contacts);
  }

  @Post(':id/invite')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  inviteContact(
    @Param('id') id: string,
    @RequestDecorator() req: AuthenticatedRequest,
  ) {
    return this.contactsService.inviteContact(req.user.sub, id);
  }
}
