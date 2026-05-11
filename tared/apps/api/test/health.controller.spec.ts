import { HealthController } from "../src/modules/health/health.controller";

describe("HealthController", () => {
  it("returns the Tared alpha health shape", () => {
    const response = new HealthController().getHealth();

    expect(response.status).toBe("ok");
    expect(response.version).toBe("tared-alpha");
    expect(new Date(response.time).toString()).not.toBe("Invalid Date");
  });
});
