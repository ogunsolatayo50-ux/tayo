import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { CallsService } from './calls.service';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    fullName: string;
    phoneNumber: string;
  };
};

@Controller('calls')
export class CallsController {
  constructor(private readonly callsService: CallsService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post('sessions')
  createSession(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      callId?: string;
      chatId?: string;
      receiverId?: string;
      callType?: 'voice' | 'video';
    },
  ) {
    return this.callsService.createSession({
      ...body,
      callerId: req.user.userId,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('sessions/:callId')
  findSession(
    @Req() req: AuthenticatedRequest,
    @Param('callId') callId: string,
  ) {
    return this.callsService.findSessionForUser(callId, req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('sessions/:callId/accept')
  acceptSession(
    @Req() req: AuthenticatedRequest,
    @Param('callId') callId: string,
  ) {
    return this.callsService.acceptSession(callId, req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('sessions/:callId/reject')
  rejectSession(
    @Req() req: AuthenticatedRequest,
    @Param('callId') callId: string,
  ) {
    return this.callsService.rejectSession(callId, req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('sessions/:callId/end')
  endSession(
    @Req() req: AuthenticatedRequest,
    @Param('callId') callId: string,
  ) {
    return this.callsService.endSession(callId, req.user.userId);
  }
}
