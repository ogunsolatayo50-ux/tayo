export interface TaredEnv {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  DATABASE_URL: string;
  SESSION_SECRET: string;
  REDIS_URL?: string;
  CORS_ALLOWED_ORIGINS?: string;
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  WEBRTC_STUN_URLS?: string;
  WEBRTC_TURN_URLS?: string;
  WEBRTC_TURN_USERNAME?: string;
  WEBRTC_TURN_CREDENTIAL?: string;
}

const REQUIRED_ENV = ["DATABASE_URL", "SESSION_SECRET"] as const;

export function validateEnv(config: Record<string, unknown>): TaredEnv {
  const missing = REQUIRED_ENV.filter((key) => typeof config[key] !== "string" || config[key] === "");

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const parsedPort = Number(config.PORT ?? 4000);

  if (!Number.isInteger(parsedPort) || parsedPort <= 0) {
    throw new Error("PORT must be a positive integer");
  }

  return {
    NODE_ENV: parseNodeEnv(config.NODE_ENV),
    PORT: parsedPort,
    DATABASE_URL: String(config.DATABASE_URL),
    SESSION_SECRET: String(config.SESSION_SECRET),
    REDIS_URL: optionalString(config.REDIS_URL),
    CORS_ALLOWED_ORIGINS: optionalString(config.CORS_ALLOWED_ORIGINS),
    S3_ENDPOINT: optionalString(config.S3_ENDPOINT),
    S3_REGION: optionalString(config.S3_REGION),
    S3_BUCKET: optionalString(config.S3_BUCKET),
    S3_ACCESS_KEY_ID: optionalString(config.S3_ACCESS_KEY_ID),
    S3_SECRET_ACCESS_KEY: optionalString(config.S3_SECRET_ACCESS_KEY),
    WEBRTC_STUN_URLS: optionalString(config.WEBRTC_STUN_URLS),
    WEBRTC_TURN_URLS: optionalString(config.WEBRTC_TURN_URLS),
    WEBRTC_TURN_USERNAME: optionalString(config.WEBRTC_TURN_USERNAME),
    WEBRTC_TURN_CREDENTIAL: optionalString(config.WEBRTC_TURN_CREDENTIAL)
  };
}

function parseNodeEnv(value: unknown): TaredEnv["NODE_ENV"] {
  if (value === "production" || value === "test" || value === "development") {
    return value;
  }

  return "development";
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
