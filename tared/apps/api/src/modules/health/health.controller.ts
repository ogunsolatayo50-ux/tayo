import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

export interface HealthResponse {
  status: "ok";
  version: "tared-alpha";
  time: string;
}

export interface ReadinessResponse {
  status: "ready";
  version: "tared-alpha";
  time: string;
  checks: {
    database: "ok";
    mediaStorage: "local-alpha";
    redis: "optional-not-used";
  };
}

@Controller("health")
export class HealthController {
  constructor(private readonly prisma?: PrismaService) {}

  @Get()
  getHealth(): HealthResponse {
    return {
      status: "ok",
      version: "tared-alpha",
      time: new Date().toISOString()
    };
  }

  @Get("ready")
  async getReadiness(): Promise<ReadinessResponse> {
    if (this.prisma === undefined) {
      throw new ServiceUnavailableException({
        status: "error",
        version: "tared-alpha",
        time: new Date().toISOString(),
        checks: {
          database: "unavailable"
        }
      });
    }

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        status: "error",
        version: "tared-alpha",
        time: new Date().toISOString(),
        checks: {
          database: "error"
        }
      });
    }

    return {
      status: "ready",
      version: "tared-alpha",
      time: new Date().toISOString(),
      checks: {
        database: "ok",
        mediaStorage: "local-alpha",
        redis: "optional-not-used"
      }
    };
  }
}
