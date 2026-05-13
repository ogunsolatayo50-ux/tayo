import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, normalize, relative } from "node:path";
import { Readable } from "node:stream";
import { TaredEnv } from "../../config/env.validation";

const LOCAL_PRIVATE_MEDIA_BUCKET = "tared-alpha-private";
const MEDIA_ROOT = join(process.cwd(), ".tared-media");

export interface PutPrivateObjectInput {
  bucket: string;
  key: string;
  body: Buffer;
  contentType: string;
  byteSize: number;
}

export interface GetPrivateObjectInput {
  bucket: string;
  key: string;
}

export interface PrivateObject {
  stream: Readable;
}

@Injectable()
export class MediaStorageService {
  private readonly driver: "local" | "s3";
  private readonly bucket: string;
  private readonly s3Client?: S3Client;

  constructor(private readonly config: ConfigService<TaredEnv, true>) {
    this.driver = this.config.get("MEDIA_STORAGE_DRIVER", { infer: true }) ?? "local";
    this.bucket = this.driver === "s3" ? requireConfig(this.config, "S3_BUCKET") : LOCAL_PRIVATE_MEDIA_BUCKET;

    if (this.driver === "s3") {
      this.s3Client = new S3Client({
        endpoint: requireConfig(this.config, "S3_ENDPOINT"),
        region: requireConfig(this.config, "S3_REGION"),
        credentials: {
          accessKeyId: requireConfig(this.config, "S3_ACCESS_KEY_ID"),
          secretAccessKey: requireConfig(this.config, "S3_SECRET_ACCESS_KEY")
        },
        forcePathStyle: this.config.get("S3_FORCE_PATH_STYLE", { infer: true }) ?? true
      });
    }
  }

  getStorageBucket(): string {
    return this.bucket;
  }

  async putPrivateObject(input: PutPrivateObjectInput): Promise<void> {
    if (this.driver === "local") {
      const filePath = storagePath(input.key);
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, input.body, { flag: "wx" });
      return;
    }

    await this.s3().send(
      new PutObjectCommand({
        Bucket: input.bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        ContentLength: input.byteSize
      })
    );
  }

  async getPrivateObject(input: GetPrivateObjectInput): Promise<PrivateObject> {
    if (this.driver === "local") {
      const filePath = storagePath(input.key);

      if (!existsSync(filePath)) {
        throw new NotFoundException("Media bytes not found");
      }

      return { stream: createReadStream(filePath) };
    }

    try {
      const response = await this.s3().send(
        new GetObjectCommand({
          Bucket: input.bucket,
          Key: input.key
        })
      );

      return { stream: await toReadableStream(response.Body) };
    } catch {
      throw new NotFoundException("Media bytes not found");
    }
  }

  async objectExists(input: GetPrivateObjectInput): Promise<boolean> {
    if (this.driver === "local") {
      return existsSync(storagePath(input.key));
    }

    try {
      await this.s3().send(
        new HeadObjectCommand({
          Bucket: input.bucket,
          Key: input.key
        })
      );
      return true;
    } catch (error) {
      if (error instanceof S3ServiceException && (error.$metadata.httpStatusCode === 404 || error.name === "NotFound")) {
        return false;
      }

      throw error;
    }
  }

  private s3(): S3Client {
    if (this.s3Client === undefined) {
      throw new NotFoundException("Media storage is unavailable");
    }

    return this.s3Client;
  }
}

function requireConfig(config: ConfigService<TaredEnv, true>, key: keyof TaredEnv): string {
  const value = config.get(key, { infer: true });

  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${key} is required for S3 media storage`);
  }

  return value;
}

async function toReadableStream(body: unknown): Promise<Readable> {
  if (body === undefined || body === null) {
    throw new NotFoundException("Media bytes not found");
  }

  if (body instanceof Readable) {
    return body;
  }

  if (typeof (body as { pipe?: unknown }).pipe === "function") {
    return body as Readable;
  }

  const byteArrayLoader = (body as { transformToByteArray?: () => Promise<Uint8Array> }).transformToByteArray;
  if (typeof byteArrayLoader === "function") {
    return Readable.from(Buffer.from(await byteArrayLoader.call(body)));
  }

  throw new NotFoundException("Media bytes not found");
}

function storagePath(storageKey: string): string {
  const candidate = normalize(join(MEDIA_ROOT, storageKey));
  const relativePath = relative(MEDIA_ROOT, candidate);

  if (relativePath.startsWith("..") || relativePath === "" || relativePath.startsWith("/") || relativePath.startsWith("\\")) {
    throw new ForbiddenException("Invalid storage key");
  }

  return candidate;
}
