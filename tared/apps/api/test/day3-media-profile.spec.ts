import { ForbiddenException } from "@nestjs/common";
import { EncryptionMode, MediaKind, MessageKind } from "@prisma/client";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { ConversationsService } from "../src/modules/conversations/conversations.service";
import { MediaStorageService } from "../src/modules/media/media-storage.service";
import { MediaService, validateGifHeader, validateUploadMetadata } from "../src/modules/media/media.service";
import { MessagesService } from "../src/modules/messages/messages.service";
import { ProfileService } from "../src/modules/profile/profile.service";
import { RealtimeService } from "../src/modules/realtime/realtime.service";
import { StoriesService } from "../src/modules/stories/stories.service";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Day 3 media, reactions, stories, profile, and frames", () => {
  it("creates authorized voice upload intents with private media metadata", async () => {
    const prisma = {
      mediaObject: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: "med_voice",
          ...data,
          encryptionKeyRef: null,
          validatedAt: null,
          createdAt: new Date("2026-05-11T00:00:00.000Z")
        }))
      }
    };
    const conversations = { assertParticipant: jest.fn().mockResolvedValue(undefined) };
    const storage = mediaStorageMock();
    const service = new MediaService(
      prisma as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      storage as unknown as MediaStorageService
    );

    const response = await service.createUploadIntent("usr_1", {
      kind: MediaKind.voice,
      fileName: "voice.m4a",
      mimeType: "audio/mp4",
      byteSize: 2400,
      durationMs: 12000,
      conversationId: "con_1"
    });

    expect(conversations.assertParticipant).toHaveBeenCalledWith("con_1", "usr_1");
    expect(prisma.mediaObject.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ storageBucket: "tared-alpha-private" })
      })
    );
    expect(response.media.kind).toBe(MediaKind.voice);
    expect(response.media.durationMs).toBe(12000);
    expect(response.media.isComplete).toBe(false);
  });

  it("stores completed uploads through configured private media storage", async () => {
    const bytes = Buffer.from("GIF89a", "ascii");
    const media = {
      ...mediaRecord("med_gif", MediaKind.gif),
      ownerUserId: "usr_1",
      conversationId: "con_1",
      storageBucket: "private-bucket",
      storageKey: "usr_1/safe.gif",
      byteSize: bytes.length,
      sha256: null,
      validatedAt: null
    };
    const prisma = {
      mediaObject: {
        findUnique: jest.fn().mockResolvedValue(media),
        update: jest.fn().mockImplementation(({ data }) => ({
          ...media,
          ...data,
          encryptionKeyRef: null,
          createdAt: new Date("2026-05-11T00:00:00.000Z")
        }))
      }
    };
    const conversations = { assertParticipant: jest.fn() };
    const storage = mediaStorageMock();
    const service = new MediaService(
      prisma as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      storage as unknown as MediaStorageService
    );

    await service.completeUpload("usr_1", "med_gif", {
      dataBase64: bytes.toString("base64"),
      sha256: sha256(bytes)
    });

    expect(storage.putPrivateObject).toHaveBeenCalledWith({
      bucket: "private-bucket",
      key: "usr_1/safe.gif",
      body: bytes,
      contentType: "image/gif",
      byteSize: bytes.length
    });
    expect(prisma.mediaObject.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sha256: sha256(bytes), validatedAt: expect.any(Date) })
      })
    );
  });

  it("denies unauthorized private conversation media access", async () => {
    const prisma = {
      mediaObject: {
        findUnique: jest.fn().mockResolvedValue({
          id: "med_1",
          ownerUserId: "usr_owner",
          conversationId: "con_1",
          kind: MediaKind.voice,
          storageBucket: "tared-alpha-private",
          storageKey: "usr_owner/voice.m4a",
          fileName: "voice.m4a",
          mimeType: "audio/mp4",
          byteSize: 2400,
          durationMs: 12000,
          width: null,
          height: null,
          encryptionMode: EncryptionMode.alpha_plaintext,
          encryptionKeyRef: null,
          validatedAt: new Date(),
          deletedAt: null,
          createdAt: new Date(),
          storyUses: []
        })
      }
    };
    const conversations = { assertParticipant: jest.fn().mockRejectedValue(new ForbiddenException("no")) };
    const storage = mediaStorageMock();
    const service = new MediaService(
      prisma as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      storage as unknown as MediaStorageService
    );

    await expect(service.getPrivateMedia("usr_intruder", "med_1")).rejects.toBeInstanceOf(ForbiddenException);
    expect(storage.getPrivateObject).not.toHaveBeenCalled();
  });

  it("validates GIF metadata and GIF87a/GIF89a headers", () => {
    expect(() =>
      validateUploadMetadata({
        kind: MediaKind.gif,
        fileName: "safe.gif",
        mimeType: "image/gif",
        byteSize: 42
      })
    ).not.toThrow();
    expect(() => validateGifHeader(Buffer.from("GIF89a-valid"))).not.toThrow();
    expect(() => validateGifHeader(Buffer.from("not-a-gif"))).toThrow(ForbiddenException);
    expect(() =>
      validateUploadMetadata({
        kind: MediaKind.gif,
        fileName: "renamed.png",
        mimeType: "image/gif",
        byteSize: 42
      })
    ).toThrow(ForbiddenException);
  });

  it("sends GIF and voice message envelopes only after media validation", async () => {
    const createdMessages: unknown[] = [];
    const prisma = {
      message: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) => {
          const message = {
            id: "msg_1",
            ...data,
            createdAt: new Date("2026-05-11T00:00:00.000Z"),
            reactions: []
          };
          createdMessages.push(message);
          return message;
        })
      },
      messageRecipientState: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
      conversation: { update: jest.fn().mockResolvedValue({}) },
      $transaction: async <T>(callback: (tx: unknown) => Promise<T>) => callback(prisma)
    };
    const conversations = {
      assertParticipant: jest.fn().mockResolvedValue(undefined),
      getParticipantUserIds: jest.fn().mockResolvedValue(["usr_1", "usr_2"])
    };
    const media = { assertMessageAttachmentUsable: jest.fn().mockResolvedValue(undefined) };
    const realtime = { emitMessageCreated: jest.fn() };
    const service = new MessagesService(
      prisma as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      media as unknown as MediaService,
      realtime as unknown as RealtimeService
    );

    const response = await service.sendMessage("con_1", "usr_1", "dev_1", {
      clientMessageId: "gif-client-id",
      kind: MessageKind.gif,
      attachmentId: "med_gif",
      encryption: { mode: EncryptionMode.alpha_plaintext, version: 0 }
    });

    expect(media.assertMessageAttachmentUsable).toHaveBeenCalledWith("usr_1", "con_1", "med_gif", MediaKind.gif);
    expect(response.message.kind).toBe(MessageKind.gif);
    expect(createdMessages).toHaveLength(1);
  });

  it("adds and removes curated emoji reactions for conversation members", async () => {
    const reaction = {
      id: "rxn_1",
      messageId: "msg_1",
      userId: "usr_2",
      emojiKey: "heart",
      createdAt: new Date("2026-05-11T00:00:00.000Z"),
      message: { conversationId: "con_1" }
    };
    const prisma = {
      message: { findUnique: jest.fn().mockResolvedValue({ id: "msg_1", conversationId: "con_1", deletedAt: null }) },
      reaction: {
        upsert: jest.fn().mockResolvedValue(reaction),
        findUnique: jest.fn().mockResolvedValue(reaction),
        delete: jest.fn().mockResolvedValue(reaction)
      }
    };
    const conversations = { assertParticipant: jest.fn().mockResolvedValue(undefined) };
    const realtime = { emitReactionAdded: jest.fn(), emitReactionRemoved: jest.fn() };
    const service = new MessagesService(
      prisma as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      { assertMessageAttachmentUsable: jest.fn() } as unknown as MediaService,
      realtime as unknown as RealtimeService
    );

    const added = await service.addReaction("msg_1", "usr_2", { emoji: "heart" });
    const removed = await service.removeReaction("msg_1", "rxn_1", "usr_2");

    expect(added.reaction.emoji).toBe("heart");
    expect(removed.ok).toBe(true);
    expect(realtime.emitReactionAdded).toHaveBeenCalled();
    expect(realtime.emitReactionRemoved).toHaveBeenCalledWith("con_1", "msg_1", "rxn_1", "usr_2");
  });

  it("creates, lists, deletes, and filters active image stories", async () => {
    const story = {
      id: "story_1",
      userId: "usr_1",
      mediaId: "med_story",
      captionAlpha: "alpha",
      createdAt: new Date("2026-05-11T00:00:00.000Z"),
      expiresAt: new Date(Date.now() + 60_000),
      deletedAt: null,
      user: { displayName: "Ari" },
      media: mediaRecord("med_story", MediaKind.story_image)
    };
    const prisma = {
      story: {
        create: jest.fn().mockResolvedValue(story),
        findMany: jest.fn().mockImplementation(({ where }) => {
          expect(where.deletedAt).toBeNull();
          expect(where.expiresAt.gt).toBeInstanceOf(Date);
          return [story];
        }),
        findUnique: jest.fn().mockResolvedValue(story),
        update: jest.fn().mockResolvedValue({ ...story, deletedAt: new Date() })
      }
    };
    const media = { assertStoryImageUsable: jest.fn().mockResolvedValue(mediaRecord("med_story", MediaKind.story_image)) };
    const realtime = { emitStoryCreated: jest.fn(), emitStoryDeleted: jest.fn() };
    const service = new StoriesService(
      prisma as unknown as PrismaService,
      media as unknown as MediaService,
      realtime as unknown as RealtimeService
    );

    const created = await service.createStory("usr_1", { mediaId: "med_story", captionAlpha: "alpha" });
    const feed = await service.listFeed();
    const deleted = await service.deleteStory("usr_1", "story_1");

    expect(created.story.id).toBe("story_1");
    expect(feed.stories).toHaveLength(1);
    expect(deleted.ok).toBe(true);
  });

  it("updates profile settings and persists frame choices", async () => {
    const user = {
      id: "usr_1",
      email: "ari@example.com",
      displayName: "Ari",
      avatarMediaId: null,
      themePreference: "dark_blue_futuristic",
      frameOptionId: null
    };
    const frame = {
      id: "frame_1",
      key: "neon_orbit",
      displayName: "Neon Orbit",
      themeFamily: "dark_blue_futuristic",
      isEnabled: true
    };
    const prisma = {
      user: { update: jest.fn().mockResolvedValue({ ...user, displayName: "Ari Prime", frameOptionId: frame.id }) },
      frameOption: {
        upsert: jest.fn().mockResolvedValue(frame),
        findMany: jest.fn().mockResolvedValue([frame]),
        findUnique: jest.fn().mockResolvedValue(frame)
      }
    };
    const service = new ProfileService(
      prisma as unknown as PrismaService,
      { assertAvatarUsable: jest.fn() } as unknown as MediaService
    );

    const updated = await service.updateProfile("usr_1", {
      displayName: "Ari Prime",
      themePreference: "dark_blue_futuristic"
    });
    const frames = await service.listFrames();
    const frameResult = await service.setFrame("usr_1", { frameOptionId: "frame_1" });

    expect(updated.user.displayName).toBe("Ari Prime");
    expect(frames.frames).toHaveLength(1);
    expect(frameResult.frame.key).toBe("neon_orbit");
  });
});

function mediaRecord(id: string, kind: MediaKind) {
  return {
    id,
    ownerUserId: "usr_1",
    conversationId: null,
    kind,
    storageBucket: "tared-alpha-private",
    storageKey: `usr_1/${id}`,
    fileName: kind === MediaKind.gif ? "safe.gif" : "story.png",
    mimeType: kind === MediaKind.gif ? "image/gif" : "image/png",
    byteSize: 42,
    durationMs: null,
    width: 120,
    height: 120,
    sha256: null,
    encryptionMode: EncryptionMode.alpha_plaintext,
    encryptionKeyRef: null,
    validatedAt: new Date(),
    deletedAt: null,
    createdAt: new Date("2026-05-11T00:00:00.000Z")
  };
}

function mediaStorageMock() {
  return {
    getStorageBucket: jest.fn().mockReturnValue("tared-alpha-private"),
    putPrivateObject: jest.fn().mockResolvedValue(undefined),
    getPrivateObject: jest.fn().mockResolvedValue({ stream: Readable.from(Buffer.from("media")) }),
    objectExists: jest.fn().mockResolvedValue(true)
  };
}

function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}
