import { validateEnv } from "../src/config/env.validation";

const baseEnv = {
  NODE_ENV: "development",
  PORT: "4000",
  DATABASE_URL: "postgresql://tared:tared_dev_password@localhost:5433/tared_alpha?schema=public",
  SESSION_SECRET: "test-secret"
};

describe("validateEnv", () => {
  it("requires alpha deployment essentials", () => {
    expect(() => validateEnv({ ...baseEnv, DATABASE_URL: "" })).toThrow(
      "Missing required environment variables: DATABASE_URL"
    );
  });

  it("keeps Redis, S3, and TURN optional for local alpha", () => {
    expect(validateEnv(baseEnv)).toMatchObject({
      NODE_ENV: "development",
      PORT: 4000,
      DATABASE_URL: baseEnv.DATABASE_URL,
      SESSION_SECRET: baseEnv.SESSION_SECRET
    });
  });

  it("rejects invalid rate limit formats", () => {
    expect(() => validateEnv({ ...baseEnv, RATE_LIMIT_AUTH: "many" })).toThrow(
      "RATE_LIMIT_AUTH must use a format like 20/minute or 5/second"
    );
  });
});
