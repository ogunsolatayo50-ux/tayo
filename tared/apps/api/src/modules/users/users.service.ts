import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { toUserSummary } from "../auth/auth.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async searchUsers(query: string, actingUserId: string) {
    const normalized = typeof query === "string" ? query.trim() : "";

    if (normalized.length < 2) {
      return { users: [] };
    }

    const users = await this.prisma.user.findMany({
      where: {
        id: { not: actingUserId },
        OR: [
          { email: { contains: normalized, mode: "insensitive" } },
          { displayName: { contains: normalized, mode: "insensitive" } }
        ]
      },
      orderBy: { displayName: "asc" },
      take: 20
    });

    return { users: users.map(toUserSummary) };
  }
}
