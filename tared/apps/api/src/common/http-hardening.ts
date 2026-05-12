import { INestApplication, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { TaredEnv } from "../config/env.validation";

type HeaderValue = string | string[] | undefined;

interface MiddlewareRequest {
  ip?: string;
  method?: string;
  originalUrl?: string;
  path?: string;
  headers: Record<string, HeaderValue>;
}

interface MiddlewareResponse {
  setHeader(name: string, value: string): void;
  status(code: number): MiddlewareResponse;
  json(body: unknown): void;
}

type NextFunction = () => void;

interface RateRule {
  count: number;
  windowMs: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const DEFAULT_RATE_LIMITS = {
  auth: "20/minute",
  messages: "120/minute",
  media: "30/minute",
  signaling: "120/minute"
} as const;

const LOCAL_DEV_CORS_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"] as const;
const rateBuckets = new Map<string, RateBucket>();

export function configureCors(app: INestApplication, env: TaredEnv): void {
  const allowedOrigins = resolveAllowedCorsOrigins(env);

  app.enableCors({
    origin(origin, callback) {
      if (origin === undefined || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("CORS origin is not allowed"), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id"]
  });
}

export function applyHttpHardening(app: INestApplication, env: TaredEnv): void {
  const logger = new Logger("TaredHttp");
  const rateRules = {
    auth: parseRateRule(env.RATE_LIMIT_AUTH ?? DEFAULT_RATE_LIMITS.auth),
    messages: parseRateRule(env.RATE_LIMIT_MESSAGES ?? DEFAULT_RATE_LIMITS.messages),
    media: parseRateRule(env.RATE_LIMIT_MEDIA ?? DEFAULT_RATE_LIMITS.media),
    signaling: parseRateRule(env.RATE_LIMIT_SIGNALING ?? DEFAULT_RATE_LIMITS.signaling)
  };

  app.use((request: MiddlewareRequest, response: MiddlewareResponse, next: NextFunction) => {
    const requestId = readRequestId(request.headers["x-request-id"]);
    response.setHeader("X-Request-Id", requestId);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    response.setHeader("Cross-Origin-Resource-Policy", "same-site");
    response.setHeader("X-Permitted-Cross-Domain-Policies", "none");

    if (env.NODE_ENV === "production") {
      response.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    }

    if (request.method === "OPTIONS") {
      next();
      return;
    }

    const category = rateCategoryFor(request.originalUrl ?? request.path ?? "");
    if (category !== null && isRateLimited(request, category, rateRules[category])) {
      logger.warn(`Rate limit exceeded for ${category}`);
      response.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests",
          requestId
        }
      });
      return;
    }

    next();
  });
}

function readRequestId(value: HeaderValue): string {
  const raw = Array.isArray(value) ? value[0] : value;

  if (typeof raw === "string" && /^[a-zA-Z0-9_.:-]{8,80}$/.test(raw)) {
    return raw;
  }

  return `req_${randomUUID()}`;
}

function rateCategoryFor(url: string): keyof typeof DEFAULT_RATE_LIMITS | null {
  if (url.startsWith("/v2/auth/")) {
    return "auth";
  }

  if (url.includes("/messages")) {
    return "messages";
  }

  if (url.startsWith("/v2/media/")) {
    return "media";
  }

  if (url.startsWith("/v2/calls")) {
    return "signaling";
  }

  return null;
}

function isRateLimited(
  request: MiddlewareRequest,
  category: keyof typeof DEFAULT_RATE_LIMITS,
  rule: RateRule
): boolean {
  const now = Date.now();
  const key = `${category}:${clientKey(request)}`;
  const bucket = rateBuckets.get(key);

  if (bucket === undefined || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + rule.windowMs });
    return false;
  }

  bucket.count += 1;
  return bucket.count > rule.count;
}

function clientKey(request: MiddlewareRequest): string {
  const forwardedFor = request.headers["x-forwarded-for"];
  const firstForwarded = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;

  if (typeof firstForwarded === "string" && firstForwarded.trim().length > 0) {
    return firstForwarded.split(",")[0]?.trim() ?? "unknown";
  }

  return request.ip ?? "unknown";
}

function parseRateRule(value: string): RateRule {
  const match = /^(\d+)\/(second|sec|minute|min)$/i.exec(value.trim());

  if (match === null) {
    throw new Error(`Invalid rate limit format: ${value}`);
  }

  const count = Number(match[1]);
  const unit = match[2]?.toLowerCase();

  if (!Number.isInteger(count) || count <= 0) {
    throw new Error(`Invalid rate limit count: ${value}`);
  }

  return {
    count,
    windowMs: unit === "second" || unit === "sec" ? 1_000 : 60_000
  };
}

function parseCsv(value: string | undefined): string[] {
  return value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean) ?? [];
}

function resolveAllowedCorsOrigins(env: TaredEnv): string[] {
  const configured = parseCsv(env.CORS_ALLOWED_ORIGINS);

  if (env.NODE_ENV === "production" && configured.includes("*")) {
    throw new Error("Wildcard CORS is not allowed in production");
  }

  if (configured.length > 0) {
    return configured;
  }

  return env.NODE_ENV === "production" ? [] : [...LOCAL_DEV_CORS_ORIGINS];
}
