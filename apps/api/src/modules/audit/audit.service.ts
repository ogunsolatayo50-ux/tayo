import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type AuditAction =
  | 'auth.signup'
  | 'auth.login'
  | 'auth.logout'
  | 'auth.token_refresh'
  | 'auth.otp_sent'
  | 'auth.otp_verified'
  | 'message.send'
  | 'message.delete'
  | 'file.upload'
  | 'file.download'
  | 'settings.change'
  | 'avatar.transform'
  | 'user.profile_update'
  | 'user.block'
  | 'admin.action';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(
    userId: string | null,
    action: string,
    metadata: Prisma.InputJsonObject,
    request?: { ip?: string; userAgent?: string },
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId,
          action,
          metadata,
          ipAddress: request?.ip ?? null,
          userAgent: request?.userAgent ?? null,
        },
      });
    } catch (err) {
      // Never let audit logging crash the main flow
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Audit log failed: ${message}`);
    }
  }

  async getUserAuditLogs(userId: string, limit = 50) {
    return this.prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async getRecentLogs(limit = 100) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
