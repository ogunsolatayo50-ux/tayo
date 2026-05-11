import { ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ConversationType, DevicePlatform, EncryptionMode, MessageKind } from "@prisma/client";
import { TaredEnv } from "../src/config/env.validation";
import { AuthService } from "../src/modules/auth/auth.service";
import { AuthenticatedPrincipal } from "../src/modules/auth/auth.types";
import { CallsService } from "../src/modules/calls/calls.service";
import { ConversationsService } from "../src/modules/conversations/conversations.service";
import { MediaService } from "../src/modules/media/media.service";
import { MessagesService } from "../src/modules/messages/messages.service";
import { RealtimeGateway } from "../src/modules/realtime/realtime.gateway";
import { RealtimeService } from "../src/modules/realtime/realtime.service";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Day 2 auth, chat, message, and realtime foundation", () => {
  let prisma: InMemoryPrisma;
  let authService: AuthService;
  let conversationsService: ConversationsService;
  let realtimeService: RealtimeService;
  let messagesService: MessagesService;

  beforeEach(() => {
    prisma = new InMemoryPrisma();
    authService = new AuthService(
      prisma.asPrisma(),
      { get: () => "test-session-secret" } as unknown as ConfigService<TaredEnv, true>
    );
    conversationsService = new ConversationsService(prisma.asPrisma());
    realtimeService = new RealtimeService();
    messagesService = new MessagesService(
      prisma.asPrisma(),
      conversationsService,
      { assertMessageAttachmentUsable: jest.fn() } as unknown as MediaService,
      realtimeService
    );
  });

  it("signs up, logs in, and returns the authenticated current user", async () => {
    const signup = await authService.signup({
      email: "ARI@example.com",
      password: "strong-password",
      displayName: "Ari",
      device: {
        platform: DevicePlatform.ios,
        deviceName: "Ari iPhone"
      }
    });

    expect(signup.user.email).toBe("ari@example.com");
    expect(signup.session.token).toContain(".");
    expect(signup.device.platform).toBe(DevicePlatform.ios);

    const principal = await authService.validateAccessToken(signup.session.token);
    const current = await authService.currentUser(principal);

    expect(current.user.id).toBe(signup.user.id);
    expect(current.devices).toHaveLength(1);

    const login = await authService.login({
      email: "ari@example.com",
      password: "strong-password",
      device: {
        platform: DevicePlatform.android,
        deviceName: "Ari Pixel"
      }
    });

    expect(login.user.id).toBe(signup.user.id);
    expect(login.device.platform).toBe(DevicePlatform.android);
  });

  it("creates and lists direct conversations without duplicates", async () => {
    const ari = prisma.seedUser("ari@example.com", "Ari");
    const sam = prisma.seedUser("sam@example.com", "Sam");

    const first = await conversationsService.createOrGetDirectConversation(ari.id, {
      participantUserId: sam.id
    });
    const second = await conversationsService.createOrGetDirectConversation(sam.id, {
      participantUserId: ari.id
    });
    const list = await conversationsService.listUserConversations(ari.id);

    expect(second.conversation.id).toBe(first.conversation.id);
    expect(list.conversations).toHaveLength(1);
    expect(list.conversations[0]?.participants.map((participant) => participant.userId).sort()).toEqual(
      [ari.id, sam.id].sort()
    );
  });

  it("sends and lists text message envelopes for participants only", async () => {
    const ari = prisma.seedUser("ari@example.com", "Ari");
    const sam = prisma.seedUser("sam@example.com", "Sam");
    const intruder = prisma.seedUser("intruder@example.com", "Mallory");
    const device = prisma.seedDevice(ari.id, DevicePlatform.ios, "Ari iPhone");
    const direct = await conversationsService.createOrGetDirectConversation(ari.id, {
      participantUserId: sam.id
    });

    const sent = await messagesService.sendMessage(direct.conversation.id, ari.id, device.id, {
      clientMessageId: "client-1",
      kind: MessageKind.text,
      body: { text: "hello" },
      encryption: {
        mode: EncryptionMode.alpha_plaintext,
        version: 0
      }
    });
    const listed = await messagesService.listMessages(direct.conversation.id, sam.id);

    expect(sent.message.body).toEqual({ text: "hello" });
    expect(sent.message.encryption).toEqual({ mode: EncryptionMode.alpha_plaintext, version: 0 });
    expect(listed.messages).toHaveLength(1);
    await expect(messagesService.listMessages(direct.conversation.id, intruder.id)).rejects.toBeInstanceOf(
      ForbiddenException
    );
  });

  it("rejects unauthorized realtime sockets and room joins", async () => {
    const auth = {
      validateAccessToken: jest.fn().mockRejectedValue(new Error("bad token"))
    };
    const conversations = {
      assertParticipant: jest.fn().mockRejectedValue(new ForbiddenException("nope"))
    };
    const gateway = new RealtimeGateway(
      auth as unknown as AuthService,
      conversations as unknown as ConversationsService,
      {} as unknown as CallsService,
      realtimeService
    );
    const socket = makeSocket();

    await gateway.handleConnection(socket as never);

    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.emit).toHaveBeenCalledWith(
      "server:error",
      expect.objectContaining({ code: "UNAUTHORIZED" })
    );

    socket.data.principal = {
      userId: "usr_1",
      sessionId: "ses_1",
      deviceId: "dev_1",
      token: "token"
    };

    await gateway.handleConversationJoin(socket as never, { conversationId: "con_1" });

    expect(socket.join).not.toHaveBeenCalledWith("conversation:con_1");
    expect(socket.emit).toHaveBeenCalledWith(
      "server:error",
      expect.objectContaining({ code: "ROOM_FORBIDDEN" })
    );
  });
});

interface MockRealtimeSocket {
  handshake: {
    auth: Record<string, unknown>;
    headers: Record<string, string | undefined>;
  };
  data: {
    principal?: AuthenticatedPrincipal;
  };
  emit: jest.Mock;
  disconnect: jest.Mock;
  join: jest.Mock;
  leave: jest.Mock;
}

function makeSocket(): MockRealtimeSocket {
  return {
    handshake: {
      auth: {},
      headers: {}
    },
    data: {},
    emit: jest.fn(),
    disconnect: jest.fn(),
    join: jest.fn(),
    leave: jest.fn()
  };
}

interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  avatarMediaId: string | null;
  themePreference: string | null;
  frameOptionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DeviceRow {
  id: string;
  userId: string;
  platform: DevicePlatform;
  deviceName: string;
  pushToken: string | null;
  lastSeenAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface SessionRow {
  id: string;
  userId: string;
  deviceId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface ConversationRow {
  id: string;
  type: ConversationType;
  directPairKey: string | null;
  lastMessageId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ParticipantRow {
  id: string;
  conversationId: string;
  userId: string;
  role: string;
  joinedAt: Date;
  leftAt: Date | null;
}

interface MessageRow {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderDeviceId: string | null;
  clientMessageId: string;
  kind: MessageKind;
  encryptionMode: EncryptionMode;
  encryptionVersion: number;
  plaintextBodyAlpha: unknown;
  attachmentId: string | null;
  createdAt: Date;
  deletedAt: Date | null;
  reactions: Array<{
    id: string;
    emojiKey: string;
    userId: string;
    createdAt: Date;
  }>;
}

class InMemoryPrisma {
  private counter = 0;
  private readonly users: UserRow[] = [];
  private readonly devices: DeviceRow[] = [];
  private readonly sessions: SessionRow[] = [];
  private readonly conversations: ConversationRow[] = [];
  private readonly participants: ParticipantRow[] = [];
  private readonly messages: MessageRow[] = [];
  readonly user = {
    create: async ({ data }: { data: Partial<UserRow> }) => {
      if (this.users.some((user) => user.email === data.email)) {
        throw new Error("unique");
      }

      const user = this.seedUser(String(data.email), String(data.displayName), String(data.passwordHash));
      user.themePreference = data.themePreference ?? null;
      return user;
    },
    findUnique: async ({ where, include }: { where: { id?: string; email?: string }; include?: { devices?: unknown } }) => {
      const user = this.users.find((candidate) => candidate.id === where.id || candidate.email === where.email) ?? null;

      if (user !== null && include?.devices !== undefined) {
        return {
          ...user,
          devices: this.devices.filter((device) => device.userId === user.id)
        };
      }

      return user;
    },
    findMany: async () => this.users
  };
  readonly device = {
    create: async ({ data }: { data: Partial<DeviceRow> }) =>
      this.seedDevice(String(data.userId), data.platform as DevicePlatform, String(data.deviceName), data.pushToken),
    update: async ({ where, data }: { where: { id: string }; data: Partial<DeviceRow> }) => {
      const device = this.devices.find((candidate) => candidate.id === where.id);

      if (device === undefined) {
        throw new Error("device not found");
      }

      Object.assign(device, data);
      return device;
    },
    findMany: async ({ where }: { where: { userId: string } }) =>
      this.devices.filter((device) => device.userId === where.userId)
  };
  readonly session = {
    create: async ({ data }: { data: Partial<SessionRow> }) => {
      const session: SessionRow = {
        id: String(data.id),
        userId: String(data.userId),
        deviceId: String(data.deviceId),
        tokenHash: String(data.tokenHash),
        expiresAt: data.expiresAt ?? new Date(),
        revokedAt: null,
        createdAt: new Date()
      };
      this.sessions.push(session);
      return session;
    },
    findUnique: async ({ where, include }: { where: { id: string }; include?: { user?: unknown; device?: unknown } }) => {
      const session = this.sessions.find((candidate) => candidate.id === where.id) ?? null;

      if (session === null || include === undefined) {
        return session;
      }

      return {
        ...session,
        user: this.users.find((user) => user.id === session.userId),
        device: this.devices.find((device) => device.id === session.deviceId)
      };
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<SessionRow> }) => {
      const session = this.sessions.find((candidate) => candidate.id === where.id);

      if (session === undefined) {
        throw new Error("session not found");
      }

      Object.assign(session, data);
      return session;
    }
  };
  readonly conversation = {
    findUnique: async ({ where }: { where: { id?: string; directPairKey?: string | null } }) => {
      const conversation =
        this.conversations.find(
          (candidate) => candidate.id === where.id || candidate.directPairKey === where.directPairKey
        ) ?? null;

      return conversation === null ? null : this.withConversationIncludes(conversation);
    },
    create: async ({ data }: { data: { type: ConversationType; directPairKey: string; participants: { create: Array<{ userId: string }> } } }) => {
      const conversation: ConversationRow = {
        id: this.nextId("con"),
        type: data.type,
        directPairKey: data.directPairKey,
        lastMessageId: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      this.conversations.push(conversation);
      data.participants.create.forEach((participant) => {
        this.participants.push({
          id: this.nextId("part"),
          conversationId: conversation.id,
          userId: participant.userId,
          role: "member",
          joinedAt: new Date(),
          leftAt: null
        });
      });
      return this.withConversationIncludes(conversation);
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<ConversationRow> }) => {
      const conversation = this.conversations.find((candidate) => candidate.id === where.id);

      if (conversation === undefined) {
        throw new Error("conversation not found");
      }

      Object.assign(conversation, data, { updatedAt: new Date() });
      return conversation;
    }
  };
  readonly conversationParticipant = {
    findUnique: async ({ where }: { where: { conversationId_userId: { conversationId: string; userId: string } } }) =>
      this.participants.find(
        (participant) =>
          participant.conversationId === where.conversationId_userId.conversationId &&
          participant.userId === where.conversationId_userId.userId
      ) ?? null,
    findMany: async ({ where, include }: { where: { userId?: string; conversationId?: string; leftAt?: null }; include?: unknown }) => {
      const rows = this.participants.filter(
        (participant) =>
          (where.userId === undefined || participant.userId === where.userId) &&
          (where.conversationId === undefined || participant.conversationId === where.conversationId) &&
          (where.leftAt === undefined || participant.leftAt === where.leftAt)
      );

      if (include === undefined) {
        return rows.map((participant) => ({ userId: participant.userId }));
      }

      return rows.map((participant) => ({
        ...participant,
        conversation: this.withConversationIncludes(
          this.conversations.find((conversation) => conversation.id === participant.conversationId) as ConversationRow
        )
      }));
    }
  };
  readonly message = {
    findUnique: async ({ where }: { where: { senderUserId_clientMessageId: { senderUserId: string; clientMessageId: string } } }) =>
      this.messages.find(
        (message) =>
          message.senderUserId === where.senderUserId_clientMessageId.senderUserId &&
          message.clientMessageId === where.senderUserId_clientMessageId.clientMessageId
      ) ?? null,
    create: async ({ data }: { data: Partial<MessageRow> }) => {
      const message: MessageRow = {
        id: this.nextId("msg"),
        conversationId: String(data.conversationId),
        senderUserId: String(data.senderUserId),
        senderDeviceId: data.senderDeviceId ?? null,
        clientMessageId: String(data.clientMessageId),
        kind: data.kind ?? MessageKind.text,
        encryptionMode: data.encryptionMode ?? EncryptionMode.alpha_plaintext,
        encryptionVersion: data.encryptionVersion ?? 0,
        plaintextBodyAlpha: data.plaintextBodyAlpha ?? null,
        attachmentId: data.attachmentId ?? null,
        createdAt: new Date(),
        deletedAt: null,
        reactions: []
      };
      this.messages.push(message);
      return message;
    },
    findMany: async ({ where, take }: { where: { conversationId: string }; take: number }) =>
      this.messages
        .filter((message) => message.conversationId === where.conversationId && message.deletedAt === null)
        .slice(0, take)
  };
  readonly messageRecipientState = {
    createMany: async () => ({ count: 0 })
  };

  asPrisma(): PrismaService {
    return this as unknown as PrismaService;
  }

  seedUser(email: string, displayName: string, passwordHash = "scrypt:test:test"): UserRow {
    const user: UserRow = {
      id: this.nextId("usr"),
      email,
      passwordHash,
      displayName,
      avatarMediaId: null,
      themePreference: null,
      frameOptionId: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.push(user);
    return user;
  }

  seedDevice(userId: string, platform: DevicePlatform, deviceName: string, pushToken?: string | null): DeviceRow {
    const device: DeviceRow = {
      id: this.nextId("dev"),
      userId,
      platform,
      deviceName,
      pushToken: pushToken ?? null,
      lastSeenAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.devices.push(device);
    return device;
  }

  async $transaction<T>(callback: (tx: InMemoryPrisma) => Promise<T>): Promise<T> {
    return callback(this);
  }

  private withConversationIncludes(conversation: ConversationRow) {
    return {
      ...conversation,
      participants: this.participants
        .filter((participant) => participant.conversationId === conversation.id && participant.leftAt === null)
        .map((participant) => ({
          ...participant,
          user: {
            displayName: this.users.find((user) => user.id === participant.userId)?.displayName ?? "Unknown"
          }
        })),
      messages: this.messages
        .filter((message) => message.conversationId === conversation.id && message.deletedAt === null)
        .slice(-1)
    };
  }

  private nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}_${this.counter}`;
  }
}
