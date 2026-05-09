import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { getJwtSecret } from './jwt.config';

const SALT_ROUNDS = 12;
const REFRESH_TOKEN_BYTES = 40;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  // ─── Token Helpers ──────────────────────────────────────────────────────
  private async generateTokens(
    userId: string,
    phoneNumber: string,
    fullName: string,
  ) {
    const [accessToken, rawRefresh] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, phoneNumber, fullName },
        { expiresIn: '15m', secret: getJwtSecret() },
      ),
      Promise.resolve(randomBytes(REFRESH_TOKEN_BYTES).toString('hex')),
    ]);

    const refreshTokenHash = await bcrypt.hash(rawRefresh, SALT_ROUNDS);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.prisma.refreshToken.upsert({
      where: { userId },
      create: { userId, tokenHash: refreshTokenHash, expiresAt },
      update: { tokenHash: refreshTokenHash, expiresAt },
    });

    return { accessToken, refreshToken: rawRefresh };
  }

  // ─── Safe public user shape (never expose hashes or key material) ─────────
  private safeUser(user: Record<string, unknown>) {
    const safe = { ...user };
    delete safe.passwordHash;
    delete safe.totpSecret;
    delete safe.encryptedPrivateIdentityKeyBackup;
    delete safe.identityKeyBackupSalt;
    delete safe.identityKeyBackupKdf;
    delete safe.failedLoginAttempts;
    delete safe.lockedUntil;
    return safe;
  }

  // ─── Signup ─────────────────────────────────────────────────────────────
  async signup(dto: {
    fullName: string;
    phoneNumber: string;
    username?: string;
    password?: string;
  }) {
    // Validate unique constraints
    const [existingPhone, existingUsername] = await Promise.all([
      this.prisma.user.findUnique({ where: { phoneNumber: dto.phoneNumber } }),
      dto.username
        ? this.prisma.user.findUnique({ where: { username: dto.username } })
        : Promise.resolve(null),
    ]);

    if (existingPhone)
      throw new ConflictException('Phone number already registered');
    if (existingUsername) throw new ConflictException('Username already taken');

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, SALT_ROUNDS)
      : null;

    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName,
        phoneNumber: dto.phoneNumber,
        username: dto.username,
        passwordHash,
        settings: { create: {} },
      },
      include: { settings: true },
    });

    await this.audit.log(user.id, 'auth.signup', {
      phoneNumber: dto.phoneNumber,
    });
    const tokens = await this.generateTokens(
      user.id,
      user.phoneNumber,
      user.fullName,
    );
    return {
      ...tokens,
      user: this.safeUser(user as unknown as Record<string, unknown>),
    };
  }

  // ─── Login with phone or username ───────────────────────────────────────
  async login(identifier: string, password?: string) {
    const isUsername =
      identifier.startsWith('@') || !identifier.startsWith('+');

    const user = await this.prisma.user.findFirst({
      where: isUsername
        ? { username: identifier.replace('@', '') }
        : { phoneNumber: identifier },
      include: { settings: true },
    });

    if (!user) {
      await this.audit.log(null, 'auth.login_failed', {
        identifier,
        reason: 'user_not_found',
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    // Account lockout check
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const retryAfterSec = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 1000,
      );
      await this.audit.log(user.id, 'auth.login_failed', {
        identifier,
        reason: 'account_locked',
      });
      throw new HttpException(
        `Account locked. Try again in ${Math.ceil(retryAfterSec / 60)} minute(s).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Password check
    if (user.passwordHash) {
      if (!password) throw new UnauthorizedException('Password required');
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        const newFailCount = user.failedLoginAttempts + 1;
        const shouldLock = newFailCount >= MAX_FAILED_ATTEMPTS;
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: newFailCount,
            lockedUntil: shouldLock
              ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
              : undefined,
          },
        });
        await this.audit.log(user.id, 'auth.login_failed', {
          identifier,
          reason: 'wrong_password',
          attempt: newFailCount,
        });
        throw new UnauthorizedException('Invalid credentials');
      }
    }

    // Successful login — reset lockout counters
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    await this.audit.log(user.id, 'auth.login', { identifier });
    const tokens = await this.generateTokens(
      user.id,
      user.phoneNumber,
      user.fullName,
    );
    return {
      ...tokens,
      user: this.safeUser(user as unknown as Record<string, unknown>),
    };
  }

  // ─── Refresh Token Rotation ──────────────────────────────────────────────
  async refreshTokens(userId: string, rawRefreshToken: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { userId },
    });
    if (!stored) throw new UnauthorizedException('Session not found');
    if (stored.expiresAt < new Date())
      throw new UnauthorizedException('Session expired');

    const valid = await bcrypt.compare(rawRefreshToken, stored.tokenHash);
    if (!valid) throw new UnauthorizedException('Invalid refresh token');

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    // Rotate: invalidate old, issue new pair
    await this.audit.log(userId, 'auth.token_refresh', {});
    return this.generateTokens(user.id, user.phoneNumber, user.fullName);
  }

  // ─── Logout ─────────────────────────────────────────────────────────────
  async logout(userId: string) {
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
    await this.audit.log(userId, 'auth.logout', {});
    return { message: 'Logged out successfully' };
  }

  // ─── OTP / Phone Verification ────────────────────────────────────────────
  async sendOtp(phoneNumber: string) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.prisma.phoneVerification.upsert({
      where: { phoneNumber },
      create: { phoneNumber, otpHash, expiresAt },
      update: { otpHash, expiresAt, attempts: 0 },
    });

    // In production: send via Twilio/AWS SNS
    console.log(`[OTP] ${phoneNumber}: ${otp}`);
    return { message: 'OTP sent', expiresIn: 600 };
  }

  async verifyOtp(phoneNumber: string, otp: string) {
    const record = await this.prisma.phoneVerification.findUnique({
      where: { phoneNumber },
    });

    if (!record)
      throw new BadRequestException('No OTP requested for this number');
    if (record.expiresAt < new Date())
      throw new BadRequestException('OTP expired');
    if (record.attempts >= 5)
      throw new BadRequestException('Too many attempts. Request new OTP');

    const valid = await bcrypt.compare(otp, record.otpHash);
    if (!valid) {
      await this.prisma.phoneVerification.update({
        where: { phoneNumber },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid OTP');
    }

    // Mark verified
    await this.prisma.phoneVerification.delete({ where: { phoneNumber } });
    await this.prisma.user.updateMany({
      where: { phoneNumber },
      data: { phoneVerified: true },
    });

    return { verified: true };
  }
}
