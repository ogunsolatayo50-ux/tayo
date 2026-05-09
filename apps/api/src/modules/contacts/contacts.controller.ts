import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ContactsService, ContactInput } from './contacts.service';
import { Throttle } from '@nestjs/throttler';

@Controller('contacts')
@UseGuards(JwtAuthGuard)
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  getContacts(@Request() req: any) {
    return this.contactsService.getContacts(req.user.sub);
  }

  @Get('babble')
  getBabbleContacts(@Request() req: any) {
    return this.contactsService.getBabbleContacts(req.user.sub);
  }

  @Post('sync')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  syncContacts(
    @Body() body: { contacts: ContactInput[] },
    @Request() req: any,
  ) {
    return this.contactsService.syncContacts(req.user.sub, body.contacts);
  }

  @Post(':id/invite')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  inviteContact(@Param('id') id: string, @Request() req: any) {
    return this.contactsService.inviteContact(req.user.sub, id);
  }
}
