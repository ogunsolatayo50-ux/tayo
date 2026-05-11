import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { CallsService, CreateCallDto, EndCallDto, RejectCallDto } from "./calls.service";

@Controller("calls")
@UseGuards(AuthGuard)
export class CallsController {
  constructor(private readonly callsService: CallsService) {}

  @Post()
  create(@Body() body: CreateCallDto, @Req() request: RequestWithPrincipal) {
    return this.callsService.createCall(request.user.userId, body);
  }

  @Get(":callId")
  get(@Param("callId") callId: string, @Req() request: RequestWithPrincipal) {
    return this.callsService.getCallForUser(callId, request.user.userId);
  }

  @Post(":callId/accept")
  accept(@Param("callId") callId: string, @Req() request: RequestWithPrincipal) {
    return this.callsService.acceptCall(callId, request.user.userId);
  }

  @Post(":callId/reject")
  reject(@Param("callId") callId: string, @Body() body: RejectCallDto, @Req() request: RequestWithPrincipal) {
    return this.callsService.rejectCall(callId, request.user.userId, body);
  }

  @Post(":callId/end")
  end(@Param("callId") callId: string, @Body() body: EndCallDto, @Req() request: RequestWithPrincipal) {
    return this.callsService.endCall(callId, request.user.userId, body);
  }
}
