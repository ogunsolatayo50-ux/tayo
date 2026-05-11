import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { DevicesService, RegisterDeviceDto } from "./devices.service";

@Controller("devices")
@UseGuards(AuthGuard)
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Post()
  register(@Body() body: RegisterDeviceDto, @Req() request: RequestWithPrincipal) {
    return this.devicesService.registerDevice(request.user.userId, body);
  }

  @Get("me")
  listMine(@Req() request: RequestWithPrincipal) {
    return this.devicesService.listCurrentUserDevices(request.user.userId);
  }
}
