import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private client: Redis | null = null;

  onModuleInit() {
    const host = process.env.REDIS_HOST;
    const port = process.env.REDIS_PORT;

    if (!host) {
      this.logger.warn(
        'REDIS_HOST not configured — cache operations will be no-ops',
      );
      return;
    }

    try {
      this.client = new Redis({
        host,
        port: port ? Number(port) : 6379,
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 5_000,
        commandTimeout: 3_000,
        retryStrategy: (times) =>
          times >= 3 ? null : Math.min(times * 500, 2_000),
      });

      this.client.on('error', (err: Error) => {
        this.logger.warn(`Redis error: ${err.message}`);
      });

      void this.client.connect().catch((err: Error) => {
        this.logger.warn(`Redis connection failed: ${err.message}`);
      });
    } catch (err) {
      this.logger.warn(`Redis init error: ${String(err)}`);
      this.client = null;
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  async get<T = unknown>(key: string): Promise<T | null> {
    if (!this.client) return null;
    try {
      const raw = await this.client.get(key);
      return raw !== null ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    if (!this.client) return;
    try {
      const serialized = JSON.stringify(value);
      if (ttlSeconds !== undefined) {
        await this.client.set(key, serialized, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, serialized);
      }
    } catch (err) {
      this.logger.debug(`Cache set failed [${key}]: ${String(err)}`);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (!this.client || keys.length === 0) return;
    try {
      await this.client.del(...keys);
    } catch {
      // best-effort
    }
  }

  async incr(key: string): Promise<number> {
    if (!this.client) return 1;
    try {
      return await this.client.incr(key);
    } catch {
      return 1;
    }
  }

  async expire(key: string, seconds: number): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.expire(key, seconds);
    } catch {
      // best-effort
    }
  }

  async ttl(key: string): Promise<number> {
    if (!this.client) return -2;
    try {
      return await this.client.ttl(key);
    } catch {
      return -2;
    }
  }

  get available(): boolean {
    return this.client?.status === 'ready';
  }
}
