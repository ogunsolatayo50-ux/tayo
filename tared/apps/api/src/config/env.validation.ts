export interface TaredEnv {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  DATABASE_URL: string;
  SESSION_SECRET: string;
  MEDIA_STORAGE_DRIVER?: "local" | "s3";
  REDIS_URL?: string;
  CORS_ALLOWED_ORIGINS?: string;
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_FORCE_PATH_STYLE?: boolean;
  WEBRTC_STUN_URLS?: string;
  WEBRTC_TURN_URLS?: string;
  WEBRTC_TURN_USERNAME?: string;
  WEBRTC_TURN_CREDENTIAL?: string;
  RATE_LIMIT_AUTH?: string;
  RATE_LIMIT_MESSAGES?: string;
  RATE_LIMIT_MEDIA?: string;
  RATE_LIMIT_SIGNALING?: string;
}

const REQUIRED_ENV = ["NODE_ENV", "PORT", "DATABASE_URL", "SESSION_SECRET"] as const;

export function validateEnv(config: Record<string, unknown>): TaredEnv {
  const missing = REQUIRED_ENV.filter((key) => typeof config[key] !== "string" || config[key] === "");

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const parsedPort = Number(config.PORT);

  if (!Number.isInteger(parsedPort) || parsedPort <= 0) {
    throw new Error("PORT must be a positive integer");
  }

  validateOptionalRateLimit(config.RATE_LIMIT_AUTH, "RATE_LIMIT_AUTH");
  validateOptionalRateLimit(config.RATE_LIMIT_MESSAGES, "RATE_LIMIT_MESSAGES");
  validateOptionalRateLimit(config.RATE_LIMIT_MEDIA, "RATE_LIMIT_MEDIA");
  validateOptionalRateLimit(config.RATE_LIMIT_SIGNALING, "RATE_LIMIT_SIGNALING");

  const mediaStorageDriver = parseMediaStorageDriver(config.MEDIA_STORAGE_DRIVER);
  validateS3Config(config, mediaStorageDriver);

  return {
    NODE_ENV: parseNodeEnv(config.NODE_ENV),
    PORT: parsedPort,
    DATABASE_URL: String(config.DATABASE_URL),
    SESSION_SECRET: String(config.SESSION_SECRET),
    MEDIA_STORAGE_DRIVER: mediaStorageDriver,
    REDIS_URL: optionalString(config.REDIS_URL),
    CORS_ALLOWED_ORIGINS: optionalString(config.CORS_ALLOWED_ORIGINS),
    S3_ENDPOINT: optionalString(config.S3_ENDPOINT),
    S3_REGION: optionalString(config.S3_REGION),
    S3_BUCKET: optionalString(config.S3_BUCKET),
    S3_ACCESS_KEY_ID: optionalString(config.S3_ACCESS_KEY_ID),
    S3_SECRET_ACCESS_KEY: optionalString(config.S3_SECRET_ACCESS_KEY),
    S3_FORCE_PATH_STYLE: optionalBoolean(config.S3_FORCE_PATH_STYLE, "S3_FORCE_PATH_STYLE"),
    WEBRTC_STUN_URLS: optionalString(config.WEBRTC_STUN_URLS),
    WEBRTC_TURN_URLS: optionalString(config.WEBRTC_TURN_URLS),
    WEBRTC_TURN_USERNAME: optionalString(config.WEBRTC_TURN_USERNAME),
    WEBRTC_TURN_CREDENTIAL: optionalString(config.WEBRTC_TURN_CREDENTIAL),
    RATE_LIMIT_AUTH: optionalString(config.RATE_LIMIT_AUTH),
    RATE_LIMIT_MESSAGES: optionalString(config.RATE_LIMIT_MESSAGES),
    RATE_LIMIT_MEDIA: optionalString(config.RATE_LIMIT_MEDIA),
    RATE_LIMIT_SIGNALING: optionalString(config.RATE_LIMIT_SIGNALING)
  };
}

function parseMediaStorageDriver(value: unknown): TaredEnv["MEDIA_STORAGE_DRIVER"] {
  if (value === undefined || value === "") {
    return "local";
  }

  if (value === "local" || value === "s3") {
    return value;
  }

  throw new Error("MEDIA_STORAGE_DRIVER must be local or s3");
}

function parseNodeEnv(value: unknown): TaredEnv["NODE_ENV"] {
  if (value === "production" || value === "test" || value === "development") {
    return value;
  }

  throw new Error("NODE_ENV must be development, test, or production");
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function optionalBoolean(value: unknown, key: string): boolean | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }

  if (value === true || value === "true") {
    return true;
  }

  if (value === false || value === "false") {
    return false;
  }

  throw new Error(`${key} must be true or false`);
}

function validateOptionalRateLimit(value: unknown, key: string): void {
  if (value === undefined || value === "") {
    return;
  }

  if (typeof value !== "string" || !/^\d+\/(second|sec|minute|min)$/i.test(value)) {
    throw new Error(`${key} must use a format like 20/minute or 5/second`);
  }
}

function validateS3Config(config: Record<string, unknown>, mediaStorageDriver: TaredEnv["MEDIA_STORAGE_DRIVER"]): void {
  if (mediaStorageDriver !== "s3") {
    return;
  }

  const required = ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"];
  const missing = required.filter((key) => typeof config[key] !== "string" || config[key] === "");

  if (missing.length > 0) {
    throw new Error(`Missing required S3 environment variables for MEDIA_STORAGE_DRIVER=s3: ${missing.join(", ")}`);
  }
}
