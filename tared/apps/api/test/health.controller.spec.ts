import { HealthController } from "../src/modules/health/health.controller";

describe("HealthController", () => {
  it("returns the Tared alpha health shape", () => {
    const response = new HealthController().getHealth();

    expect(response.status).toBe("ok");
    expect(response.version).toBe("tared-alpha");
    expect(new Date(response.time).toString()).not.toBe("Invalid Date");
  });

  it("reports readiness only when the database check passes", async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ ok: 1 }])
    };
    const response = await new HealthController(prisma as never).getReadiness();

    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(response.status).toBe("ready");
    expect(response.checks.database).toBe("ok");
    expect(response.checks.mediaStorage).toBe("local-alpha");
    expect(response.checks.redis).toBe("optional-not-used");
  });
});
