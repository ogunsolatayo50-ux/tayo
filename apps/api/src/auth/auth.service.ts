import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, UserStatus } from '../entities';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

export interface JwtPayload {
  sub: string;
  username: string;
  type: 'access' | 'refresh';
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface AuthResponse extends AuthTokens {
  user: Omit<User, 'password_hash' | 'verification_code'>;
}

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existingByPhone = await this.usersRepository.findOne({
      where: { phone_number: dto.phone_number },
    });
    if (existingByPhone) {
      throw new ConflictException('Phone number is already registered');
    }

    const existingByUsername = await this.usersRepository.findOne({
      where: { username: dto.username },
    });
    if (existingByUsername) {
      throw new ConflictException('Username is already taken');
    }

    const password_hash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = this.usersRepository.create({
      username: dto.username,
      phone_number: dto.phone_number,
      first_name: dto.first_name,
      last_name: dto.last_name,
      password_hash,
      status: UserStatus.ACTIVE,
      is_verified: false,
    });

    const saved = await this.usersRepository.save(user);
    return this.issueTokens(saved);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    // Try phone_number first if it looks like a phone number, then username
    const looksLikePhone = /^\+?[0-9]+$/.test(dto.identifier);
    const where = looksLikePhone
      ? { phone_number: dto.identifier }
      : { username: dto.identifier };

    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password_hash')
      .where(where)
      .getOne();

    if (!user || !user.password_hash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const matches = await bcrypt.compare(dto.password, user.password_hash);
    if (!matches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === UserStatus.BANNED) {
      throw new UnauthorizedException('Account is banned');
    }

    // Touch last_seen_at
    await this.usersRepository.update(user.id, {
      last_seen_at: new Date(),
    });

    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'dev-refresh-secret',
        ),
      });
    } catch (err) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new BadRequestException('Wrong token type');
    }

    const user = await this.usersRepository.findOne({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    return this.issueTokens(user);
  }

  async validateUserById(userId: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id: userId } });
  }

  private async issueTokens(user: User): Promise<AuthResponse> {
    const accessSecret = this.configService.get<string>(
      'JWT_SECRET',
      'dev-access-secret',
    );
    const refreshSecret = this.configService.get<string>(
      'JWT_REFRESH_SECRET',
      'dev-refresh-secret',
    );
    const accessExpiresInRaw = this.configService.get<string>(
      'JWT_EXPIRATION',
      '15m',
    );
    const refreshExpiresInRaw = this.configService.get<string>(
      'JWT_REFRESH_EXPIRATION',
      '7d',
    );
    const accessExpiresInSeconds = this.parseExpiresIn(accessExpiresInRaw);
    const refreshExpiresInSeconds = this.parseExpiresIn(refreshExpiresInRaw);

    const accessPayload: JwtPayload = {
      sub: user.id,
      username: user.username,
      type: 'access',
    };
    const refreshPayload: JwtPayload = {
      sub: user.id,
      username: user.username,
      type: 'refresh',
    };

    const access_token = await this.jwtService.signAsync(
      { ...accessPayload },
      {
        secret: accessSecret,
        expiresIn: accessExpiresInSeconds,
      },
    );

    const refresh_token = await this.jwtService.signAsync(
      { ...refreshPayload },
      {
        secret: refreshSecret,
        expiresIn: refreshExpiresInSeconds,
      },
    );

    // Strip sensitive fields from the user payload
    const { password_hash, verification_code, ...safeUser } = user as User & {
      password_hash?: string;
    };

    return {
      access_token,
      refresh_token,
      expires_in: accessExpiresInSeconds,
      user: safeUser,
    };
  }

  /**
   * Parse a string like "15m", "7d", "3600" into seconds.
   */
  private parseExpiresIn(input: string): number {
    if (/^\d+$/.test(input)) return parseInt(input, 10);
    const match = input.match(/^(\d+)([smhd])$/);
    if (!match) return 900; // default 15m
    const n = parseInt(match[1], 10);
    switch (match[2]) {
      case 's':
        return n;
      case 'm':
        return n * 60;
      case 'h':
        return n * 3600;
      case 'd':
        return n * 86400;
      default:
        return 900;
    }
  }
}
