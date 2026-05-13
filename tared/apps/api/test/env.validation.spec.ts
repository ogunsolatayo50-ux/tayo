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
      SESSION_SECRET: baseEnv.SESSION_SECRET,
      MEDIA_STORAGE_DRIVER: "local"
    });
  });

  it("does not require S3 variables for local media storage", () => {
    expect(validateEnv({ ...baseEnv, MEDIA_STORAGE_DRIVER: "local" })).toMatchObject({
      MEDIA_STORAGE_DRIVER: "local"
    });
  });

  it("requires S3 variables when S3 media storage is enabled", () => {
    expect(() => validateEnv({ ...baseEnv, MEDIA_STORAGE_DRIVER: "s3" })).toThrow(
      "Missing required S3 environment variables for MEDIA_STORAGE_DRIVER=s3: S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY"
    );
  });

  it("parses S3 media storage configuration", () => {
    expect(
      validateEnv({
        ...baseEnv,
        MEDIA_STORAGE_DRIVER: "s3",
        S3_ENDPOINT: "http://localhost:9000",
        S3_REGION: "us-east-1",
        S3_BUCKET: "tared-alpha-media",
        S3_ACCESS_KEY_ID: "local-access-key",
        S3_SECRET_ACCESS_KEY: "local-secret-key",
        S3_FORCE_PATH_STYLE: "true"
      })
    ).toMatchObject({
      MEDIA_STORAGE_DRIVER: "s3",
      S3_BUCKET: "tared-alpha-media",
      S3_FORCE_PATH_STYLE: true
    });
  });

  it("rejects invalid rate limit formats", () => {
    expect(() => validateEnv({ ...baseEnv, RATE_LIMIT_AUTH: "many" })).toThrow(
      "RATE_LIMIT_AUTH must use a format like 20/minute or 5/second"
    );
  });
});
