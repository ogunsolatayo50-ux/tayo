import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { toUserSummary } from "../auth/auth.service";
import { MediaService } from "../media/media.service";

export interface UpdateProfileDto {
  displayName?: string;
  avatarMediaId?: string | null;
  themePreference?: string | null;
}

export interface SetFrameDto {
  frameOptionId: string;
}

const DEFAULT_FRAMES = [
  { key: "neon_orbit", displayName: "Neon Orbit", themeFamily: "dark_blue_futuristic" },
  { key: "bronze_halo", displayName: "Bronze Halo", themeFamily: "dark_bronze_premium" },
  { key: "soft_luxury_ring", displayName: "Soft Luxury Ring", themeFamily: "soft_light_luxury" }
];

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (dto.avatarMediaId !== undefined && dto.avatarMediaId !== null) {
      await this.mediaService.assertAvatarUsable(userId, dto.avatarMediaId);
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.displayName === undefined ? {} : { displayName: normalizeDisplayName(dto.displayName) }),
        ...(dto.avatarMediaId === undefined ? {} : { avatarMediaId: dto.avatarMediaId }),
        ...(dto.themePreference === undefined ? {} : { themePreference: normalizeNullable(dto.themePreference) })
      }
    });

    return { user: toUserSummary(user) };
  }

  async listFrames() {
    await this.ensureDefaultFrames();
    const frames = await this.prisma.frameOption.findMany({
      where: { isEnabled: true },
      orderBy: { displayName: "asc" }
    });

    return { frames: frames.map(toFrameSummary) };
  }

  async setFrame(userId: string, dto: SetFrameDto) {
    const frame = await this.prisma.frameOption.findUnique({ where: { id: dto.frameOptionId } });

    if (frame === null || !frame.isEnabled) {
      throw new NotFoundException("Frame option not found");
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { frameOptionId: frame.id }
    });

    return { user: toUserSummary(user), frame: toFrameSummary(frame) };
  }

  private async ensureDefaultFrames(): Promise<void> {
    await Promise.all(
      DEFAULT_FRAMES.map((frame) =>
        this.prisma.frameOption.upsert({
          where: { key: frame.key },
          update: {},
          create: frame
        })
      )
    );
  }
}

function normalizeDisplayName(value: string): string {
  const trimmed = value.trim();

  if (trimmed.length < 1 || trimmed.length > 48) {
    throw new ForbiddenException("Display name must be 1-48 characters");
  }

  return trimmed;
}

function normalizeNullable(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function toFrameSummary(frame: { id: string; key: string; displayName: string; themeFamily: string; isEnabled: boolean }) {
  return {
    id: frame.id,
    key: frame.key,
    displayName: frame.displayName,
    themeFamily: frame.themeFamily,
    isEnabled: frame.isEnabled
  };
}
