import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DevicePlatform, Prisma } from "@prisma/client";
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { TaredEnv } from "../../config/env.validation";
import { PrismaService } from "../../prisma/prisma.service";
import { AuthenticatedPrincipal } from "./auth.types";

const scrypt = promisify(scryptCallback);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthDeviceDto {
  platform: DevicePlatform;
  deviceName: string;
  pushToken?: string | null;
}

export interface SignupDto {
  email: string;
  password: string;
  displayName: string;
  device: AuthDeviceDto;
}

export interface LoginDto {
  email: string;
  password: string;
  device: AuthDeviceDto;
}

interface TokenPayload {
  sub: string;
  sid: string;
  did: string;
  exp: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<TaredEnv, true>
  ) {}

  async signup(dto: SignupDto) {
    const normalized = normalizeSignup(dto);
    const passwordHash = await hashPassword(normalized.password);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: normalized.email,
            passwordHash,
            displayName: normalized.displayName,
            themePreference: "dark_blue_futuristic"
          }
        });

        const device = await tx.device.create({
          data: {
            userId: user.id,
            platform: normalized.device.platform,
            deviceName: normalized.device.deviceName,
            pushToken: normalized.device.pushToken ?? null,
            lastSeenAt: new Date()
          }
        });

        const token = this.issueToken({
          sub: user.id,
          sid: randomId("ses"),
          did: device.id,
          exp: Math.floor(expiresAt.getTime() / 1000)
        });

        const session = await tx.session.create({
          data: {
            id: this.readTokenPayload(token).sid,
            userId: user.id,
            deviceId: device.id,
            tokenHash: hashToken(token),
            expiresAt
          }
        });

        return { user, device, session, token };
      });

      return toAuthResponse(result.user, result.device, result.token, result.session.expiresAt);
    } catch (error) {
      if (isPrismaUniqueError(error)) {
        throw new ConflictException("Email is already registered");
      }

      throw error;
    }
  }

  async login(dto: LoginDto) {
    const normalized = normalizeLogin(dto);
    const user = await this.prisma.user.findUnique({ where: { email: normalized.email } });

    if (user === null || !(await verifyPassword(normalized.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const device = await this.prisma.device.create({
      data: {
        userId: user.id,
        platform: normalized.device.platform,
        deviceName: normalized.device.deviceName,
        pushToken: normalized.device.pushToken ?? null,
        lastSeenAt: new Date()
      }
    });

    const token = this.issueToken({
      sub: user.id,
      sid: randomId("ses"),
      did: device.id,
      exp: Math.floor(expiresAt.getTime() / 1000)
    });

    const session = await this.prisma.session.create({
      data: {
        id: this.readTokenPayload(token).sid,
        userId: user.id,
        deviceId: device.id,
        tokenHash: hashToken(token),
        expiresAt
      }
    });

    return toAuthResponse(user, device, token, session.expiresAt);
  }

  async logout(principal: AuthenticatedPrincipal): Promise<{ ok: true }> {
    await this.prisma.session.update({
      where: { id: principal.sessionId },
      data: { revokedAt: new Date() }
    });

    return { ok: true };
  }

  async currentUser(principal: AuthenticatedPrincipal) {
    const user = await this.prisma.user.findUnique({
      where: { id: principal.userId },
      include: {
        devices: {
          orderBy: { createdAt: "desc" },
          take: 10
        }
      }
    });

    if (user === null) {
      throw new NotFoundException("User not found");
    }

    return {
      user: toUserSummary(user),
      profile: {
        displayName: user.displayName,
        avatarMediaId: user.avatarMediaId,
        themePreference: user.themePreference,
        frameOptionId: user.frameOptionId
      },
      devices: user.devices.map(toDeviceSummary)
    };
  }

  async validateAccessToken(token: string): Promise<AuthenticatedPrincipal> {
    const payload = this.verifyToken(token);
    const tokenHash = hashToken(token);
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: true, device: true }
    });

    if (
      session === null ||
      session.tokenHash !== tokenHash ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now() ||
      session.userId !== payload.sub ||
      session.deviceId !== payload.did
    ) {
      throw new UnauthorizedException("Invalid or expired session");
    }

    await this.prisma.device.update({
      where: { id: session.deviceId },
      data: { lastSeenAt: new Date() }
    });

    return {
      userId: session.userId,
      sessionId: session.id,
      deviceId: session.deviceId,
      token
    };
  }

  private issueToken(payload: TokenPayload): string {
    const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = base64UrlEncode(JSON.stringify(payload));
    const signature = sign(`${header}.${body}`, this.getSecret());

    return `${header}.${body}.${signature}`;
  }

  private verifyToken(token: string): TokenPayload {
    const parts = token.split(".");

    if (parts.length !== 3) {
      throw new UnauthorizedException("Invalid session token");
    }

    const [header, body, signature] = parts as [string, string, string];
    const expected = sign(`${header}.${body}`, this.getSecret());

    if (!constantTimeEqual(signature, expected)) {
      throw new UnauthorizedException("Invalid session token");
    }

    const payload = parsePayload(body);

    if (payload.exp * 1000 <= Date.now()) {
      throw new UnauthorizedException("Expired session token");
    }

    return payload;
  }

  private readTokenPayload(token: string): TokenPayload {
    const body = token.split(".")[1];

    if (body === undefined) {
      throw new ForbiddenException("Malformed token");
    }

    return parsePayload(body);
  }

  private getSecret(): string {
    return this.configService.get("SESSION_SECRET", { infer: true });
  }
}

export function toUserSummary(user: {
  id: string;
  email: string;
  displayName: string;
  avatarMediaId: string | null;
  themePreference: string | null;
  frameOptionId: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarMediaId: user.avatarMediaId,
    themePreference: user.themePreference,
    frameOptionId: user.frameOptionId
  };
}

export function toDeviceSummary(device: {
  id: string;
  platform: DevicePlatform;
  deviceName: string;
  pushToken: string | null;
  lastSeenAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: device.id,
    platform: device.platform,
    deviceName: device.deviceName,
    pushToken: device.pushToken,
    lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
    createdAt: device.createdAt.toISOString()
  };
}

function toAuthResponse(
  user: Parameters<typeof toUserSummary>[0],
  device: Parameters<typeof toDeviceSummary>[0],
  token: string,
  expiresAt: Date
) {
  return {
    user: toUserSummary(user),
    session: {
      token,
      expiresAt: expiresAt.toISOString()
    },
    device: toDeviceSummary(device)
  };
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;

  return `scrypt:${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, salt, key] = storedHash.split(":");

  if (algorithm !== "scrypt" || salt === undefined || key === undefined) {
    return false;
  }

  const derived = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(key, "hex");

  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

function normalizeSignup(dto: SignupDto): SignupDto {
  const normalizedEmail = normalizeEmail(dto.email);
  const password = assertPassword(dto.password);
  const displayName = assertNonEmpty(dto.displayName, "displayName");

  return {
    email: normalizedEmail,
    password,
    displayName,
    device: normalizeDevice(dto.device)
  };
}

function normalizeLogin(dto: LoginDto): LoginDto {
  return {
    email: normalizeEmail(dto.email),
    password: assertPassword(dto.password),
    device: normalizeDevice(dto.device)
  };
}

function normalizeDevice(device: AuthDeviceDto): AuthDeviceDto {
  if (device.platform !== "ios" && device.platform !== "android") {
    throw new ForbiddenException("Unsupported device platform");
  }

  return {
    platform: device.platform,
    deviceName: assertNonEmpty(device.deviceName, "deviceName"),
    pushToken: device.pushToken ?? null
  };
}

function normalizeEmail(email: string): string {
  const normalized = assertNonEmpty(email, "email").toLowerCase();

  if (!normalized.includes("@")) {
    throw new ForbiddenException("Email must be valid");
  }

  return normalized;
}

function assertPassword(password: string): string {
  if (typeof password !== "string" || password.length < 8) {
    throw new ForbiddenException("Password must be at least 8 characters");
  }

  return password;
}

function assertNonEmpty(value: string, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ForbiddenException(`${fieldName} is required`);
  }

  return value.trim();
}

function hashToken(token: string): string {
  return createHmac("sha256", "tared-session-token-hash").update(token).digest("hex");
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function parsePayload(body: string): TokenPayload {
  const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<TokenPayload>;

  if (
    typeof parsed.sub !== "string" ||
    typeof parsed.sid !== "string" ||
    typeof parsed.did !== "string" ||
    typeof parsed.exp !== "number"
  ) {
    throw new UnauthorizedException("Invalid session token");
  }

  return {
    sub: parsed.sub,
    sid: parsed.sid,
    did: parsed.did,
    exp: parsed.exp
  };
}

function randomId(prefix: string): string {
  return `${prefix}_${randomBytes(16).toString("hex")}`;
}

function isPrismaUniqueError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export { hashToken };
