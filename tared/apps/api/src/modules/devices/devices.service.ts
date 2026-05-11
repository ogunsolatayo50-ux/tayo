import { ForbiddenException, Injectable } from "@nestjs/common";
import { DevicePlatform } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { toDeviceSummary } from "../auth/auth.service";

export interface RegisterDeviceDto {
  platform: DevicePlatform;
  deviceName: string;
  pushToken?: string | null;
}

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  async registerDevice(userId: string, dto: RegisterDeviceDto) {
    const normalized = normalizeDevice(dto);
    const device = await this.prisma.device.create({
      data: {
        userId,
        platform: normalized.platform,
        deviceName: normalized.deviceName,
        pushToken: normalized.pushToken ?? null,
        lastSeenAt: new Date()
      }
    });

    return { device: toDeviceSummary(device) };
  }

  async listCurrentUserDevices(userId: string) {
    const devices = await this.prisma.device.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });

    return { devices: devices.map(toDeviceSummary) };
  }
}

function normalizeDevice(dto: RegisterDeviceDto): RegisterDeviceDto {
  if (dto.platform !== "ios" && dto.platform !== "android") {
    throw new ForbiddenException("Unsupported device platform");
  }

  if (typeof dto.deviceName !== "string" || dto.deviceName.trim().length === 0) {
    throw new ForbiddenException("deviceName is required");
  }

  return {
    platform: dto.platform,
    deviceName: dto.deviceName.trim(),
    pushToken: dto.pushToken ?? null
  };
}
