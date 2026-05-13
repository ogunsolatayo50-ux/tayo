import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { TaredEnv } from "../src/config/env.validation";
import { MediaStorageService } from "../src/modules/media/media-storage.service";

describe("MediaStorageService", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("stores and reads private bytes with the local driver", async () => {
    const service = new MediaStorageService(configFor({ MEDIA_STORAGE_DRIVER: "local" }));
    const key = `storage-test/${randomBytes(8).toString("hex")}.txt`;
    const body = Buffer.from("private local media");

    await service.putPrivateObject({
      bucket: service.getStorageBucket(),
      key,
      body,
      contentType: "text/plain",
      byteSize: body.length
    });

    await expect(service.objectExists({ bucket: service.getStorageBucket(), key })).resolves.toBe(true);
    const object = await service.getPrivateObject({ bucket: service.getStorageBucket(), key });
    await expect(streamToBuffer(object.stream)).resolves.toEqual(body);

    await rm(join(process.cwd(), ".tared-media", "storage-test"), { recursive: true, force: true });
  });

  it("uses S3-compatible commands with the S3 driver", async () => {
    const send = jest
      .spyOn(S3Client.prototype, "send")
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ Body: Readable.from(Buffer.from("private s3 media")) } as never);
    const service = new MediaStorageService(
      configFor({
        MEDIA_STORAGE_DRIVER: "s3",
        S3_ENDPOINT: "http://localhost:9000",
        S3_REGION: "us-east-1",
        S3_BUCKET: "tared-alpha-media",
        S3_ACCESS_KEY_ID: "local-access-key",
        S3_SECRET_ACCESS_KEY: "local-secret-key",
        S3_FORCE_PATH_STYLE: true
      })
    );

    await service.putPrivateObject({
      bucket: service.getStorageBucket(),
      key: "usr_1/private.gif",
      body: Buffer.from("GIF89a"),
      contentType: "image/gif",
      byteSize: 6
    });
    await expect(service.objectExists({ bucket: service.getStorageBucket(), key: "usr_1/private.gif" })).resolves.toBe(true);
    const object = await service.getPrivateObject({ bucket: service.getStorageBucket(), key: "usr_1/private.gif" });

    expect(send.mock.calls[0]?.[0]).toBeInstanceOf(PutObjectCommand);
    expect(send.mock.calls[1]?.[0]).toBeInstanceOf(HeadObjectCommand);
    expect(send.mock.calls[2]?.[0]).toBeInstanceOf(GetObjectCommand);
    expect((send.mock.calls[0]?.[0] as PutObjectCommand).input).toMatchObject({
      Bucket: "tared-alpha-media",
      Key: "usr_1/private.gif",
      ContentType: "image/gif",
      ContentLength: 6
    });
    await expect(streamToBuffer(object.stream)).resolves.toEqual(Buffer.from("private s3 media"));
  });
});

function configFor(values: Partial<TaredEnv>): ConfigService<TaredEnv, true> {
  return {
    get: jest.fn((key: keyof TaredEnv) => values[key])
  } as unknown as ConfigService<TaredEnv, true>;
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks);
}
