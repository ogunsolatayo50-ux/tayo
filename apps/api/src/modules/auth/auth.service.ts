import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUserDto } from './dto/auth-user.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(dto: AuthUserDto) {
    let user = await this.prisma.user.findUnique({
      where: {
        phoneNumber: dto.phoneNumber,
      },
      include: {
        settings: true,
      },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          fullName: dto.fullName,
          phoneNumber: dto.phoneNumber,
          settings: {
            create: {},
          },
        },
        include: {
          settings: true,
        },
      });
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
    });

    return {
      accessToken,
      user,
    };
  }

  async login(phoneNumber: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        phoneNumber,
      },
      include: {
        settings: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
    });

    return {
      accessToken,
      user,
    };
  }
}
