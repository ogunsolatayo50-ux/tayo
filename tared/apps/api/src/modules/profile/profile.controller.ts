import { Body, Controller, Get, Patch, Put, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { RequestWithPrincipal } from "../auth/auth.types";
import { ProfileService, SetFrameDto, UpdateProfileDto } from "./profile.service";

@Controller()
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Patch("profile")
  updateProfile(@Body() body: UpdateProfileDto, @Req() request: RequestWithPrincipal) {
    return this.profileService.updateProfile(request.user.userId, body);
  }

  @Get("frames")
  frames() {
    return this.profileService.listFrames();
  }

  @Put("profile/frame")
  setFrame(@Body() body: SetFrameDto, @Req() request: RequestWithPrincipal) {
    return this.profileService.setFrame(request.user.userId, body);
  }
}
