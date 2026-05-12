import { INestApplication } from "@nestjs/common";
import { configureCors } from "../src/common/http-hardening";
import { TaredEnv } from "../src/config/env.validation";

const baseEnv: TaredEnv = {
  NODE_ENV: "development",
  PORT: 4000,
  DATABASE_URL: "postgresql://tared:tared_dev_password@localhost:5433/tared_alpha?schema=public",
  SESSION_SECRET: "test-secret"
};

describe("configureCors", () => {
  it("keeps local development usable when origins are omitted", () => {
    const app = fakeApp();

    configureCors(app, baseEnv);

    const origin = app.options.origin as CorsOriginCallback;
    const callback = jest.fn();
    origin("http://localhost:3000", callback);

    expect(callback).toHaveBeenCalledWith(null, true);
  });

  it("rejects wildcard CORS in production", () => {
    const app = fakeApp();

    expect(() =>
      configureCors(app, {
        ...baseEnv,
        NODE_ENV: "production",
        CORS_ALLOWED_ORIGINS: "*"
      })
    ).toThrow("Wildcard CORS is not allowed in production");
  });
});

type CorsOriginCallback = (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => void;

function fakeApp(): INestApplication & { options: { origin?: unknown } } {
  const app = {
    options: {},
    enableCors(options: { origin?: unknown }) {
      app.options = options;
    }
  };

  return app as INestApplication & { options: { origin?: unknown } };
}
