import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthUserDto } from './dto/auth-user.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  async signup(@Body() dto: AuthUserDto) {
    return this.authService.signup(dto);
  }

  @Post('login')
  async login(@Body() body: { phoneNumber: string }) {
    return this.authService.login(body.phoneNumber);
  }
}
