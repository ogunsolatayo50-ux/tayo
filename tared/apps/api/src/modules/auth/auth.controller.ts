import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "./auth.guard";
import { AuthService, LoginDto, SignupDto } from "./auth.service";
import { RequestWithPrincipal } from "./auth.types";

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("auth/signup")
  signup(@Body() body: SignupDto) {
    return this.authService.signup(body);
  }

  @Post("auth/login")
  login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  @Post("auth/logout")
  @UseGuards(AuthGuard)
  logout(@Req() request: RequestWithPrincipal) {
    return this.authService.logout(request.user);
  }

  @Get("me")
  @UseGuards(AuthGuard)
  currentUser(@Req() request: RequestWithPrincipal) {
    return this.authService.currentUser(request.user);
  }
}
