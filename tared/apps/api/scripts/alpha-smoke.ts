import { createHash } from "node:crypto";

interface AuthResponse {
  user: UserSummary;
  session: {
    token: string;
    expiresAt: string;
  };
  device: {
    id: string;
  };
}

interface UserSummary {
  id: string;
  email: string;
  displayName: string;
}

interface ConversationResponse {
  conversation: {
    id: string;
    participants: Array<{
      userId: string;
      displayName: string;
    }>;
  };
}

interface MessageResponse {
  message: {
    id: string;
    conversationId: string;
    kind: string;
    body: unknown;
  };
}

interface MediaUploadResponse {
  upload: {
    id: string;
    mediaId: string;
    completePath: string;
  };
  media: {
    id: string;
  };
}

interface CallResponse {
  call: {
    id: string;
    state: string;
    callerUserId: string;
    calleeUserId: string;
  };
  iceServers?: Array<{
    urls?: string[] | string;
  }>;
}

const baseUrl = readRequiredUrl("TARED_ALPHA_BASE_URL");
const password = readRequired("TARED_ALPHA_TEST_PASSWORD");
const emailPrefix = process.env.TARED_ALPHA_TEST_EMAIL_PREFIX?.trim() || "tared-alpha-smoke";
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function main(): Promise<void> {
  logStep("health");
  await expectJson<{ status: string }>("/v2/health", { method: "GET" }, (body) => body.status === "ok");
  await expectJson<{ status: string }>("/v2/health/ready", { method: "GET" }, (body) => body.status === "ready");

  logStep("signup/login/current user");
  const alice = await signup("alice", "ios");
  const bob = await signup("bob", "android");
  const carol = await signup("carol", "android");
  const aliceLogin = await login(alice.user.email, "ios");
  await authedJson<{ user: UserSummary }>("/v2/me", aliceLogin.session.token, { method: "GET" }, (body) => {
    return body.user.id === alice.user.id;
  });

  logStep("user search");
  await authedJson<{ users: UserSummary[] }>(
    `/v2/users/search?query=${encodeURIComponent(bob.user.email)}`,
    aliceLogin.session.token,
    { method: "GET" },
    (body) => body.users.some((user) => user.id === bob.user.id)
  );

  logStep("direct conversation and text message");
  const conversation = await authedJson<ConversationResponse>("/v2/conversations/direct", aliceLogin.session.token, {
    method: "POST",
    body: JSON.stringify({ participantUserId: bob.user.id })
  });
  await authedJson<{ conversations: unknown[] }>("/v2/conversations", aliceLogin.session.token, { method: "GET" });
  await authedJson<ConversationResponse>(`/v2/conversations/${conversation.conversation.id}`, bob.session.token, {
    method: "GET"
  });
  const message = await authedJson<MessageResponse>(
    `/v2/conversations/${conversation.conversation.id}/messages`,
    aliceLogin.session.token,
    {
      method: "POST",
      body: JSON.stringify({
        clientMessageId: `smoke-text-${runId}`,
        kind: "text",
        body: { text: `Tared alpha smoke ${runId}` },
        encryption: { mode: "alpha_plaintext", version: 0 }
      })
    },
    (body) => body.message.kind === "text"
  );
  await authedJson<{ messages: unknown[] }>(
    `/v2/conversations/${conversation.conversation.id}/messages?limit=10`,
    bob.session.token,
    { method: "GET" },
    (body) => body.messages.length > 0
  );
  await authedJson<{ reaction: { id: string } }>(`/v2/messages/${message.message.id}/reactions`, bob.session.token, {
    method: "POST",
    body: JSON.stringify({ emoji: "heart" })
  });

  logStep("private GIF media");
  console.log("smoke: private GIF upload/download verifies the configured media storage backend");
  const gifBytes = Buffer.from("GIF89a", "ascii");
  const media = await authedJson<MediaUploadResponse>("/v2/media/uploads", aliceLogin.session.token, {
    method: "POST",
    body: JSON.stringify({
      kind: "gif",
      fileName: `smoke-${runId}.gif`,
      mimeType: "image/gif",
      byteSize: gifBytes.length,
      conversationId: conversation.conversation.id,
      sha256: sha256(gifBytes)
    })
  });
  await authedJson<{ media: { isComplete: boolean } }>(
    media.upload.completePath,
    aliceLogin.session.token,
    {
      method: "POST",
      body: JSON.stringify({
        dataBase64: gifBytes.toString("base64"),
        sha256: sha256(gifBytes)
      })
    },
    (body) => body.media.isComplete === true
  );
  await authedBytes(`/v2/media/${media.media.id}`, bob.session.token, gifBytes.length);
  await expectStatus(`/v2/media/${media.media.id}`, carol.session.token, 403);

  logStep("call lifecycle and ICE server config");
  const videoCall = await authedJson<CallResponse>("/v2/calls", aliceLogin.session.token, {
    method: "POST",
    body: JSON.stringify({
      conversationId: conversation.conversation.id,
      targetUserId: bob.user.id,
      mediaMode: "video"
    })
  }, hasIceServers);
  await authedJson<CallResponse>(`/v2/calls/${videoCall.call.id}`, bob.session.token, { method: "GET" }, hasIceServers);
  await authedJson<CallResponse>(`/v2/calls/${videoCall.call.id}/accept`, bob.session.token, { method: "POST" });
  await authedJson<CallResponse>(`/v2/calls/${videoCall.call.id}/end`, aliceLogin.session.token, {
    method: "POST",
    body: JSON.stringify({ reason: "smoke-complete" })
  });
  const audioCall = await authedJson<CallResponse>("/v2/calls", bob.session.token, {
    method: "POST",
    body: JSON.stringify({
      conversationId: conversation.conversation.id,
      targetUserId: alice.user.id,
      mediaMode: "audio"
    })
  }, hasIceServers);
  await authedJson<CallResponse>(`/v2/calls/${audioCall.call.id}/reject`, aliceLogin.session.token, {
    method: "POST",
    body: JSON.stringify({ reason: "smoke-declined" })
  });

  logStep("logout");
  await authedJson<{ ok: boolean }>("/v2/auth/logout", aliceLogin.session.token, { method: "POST" });

  console.log("Tared alpha backend smoke test passed.");
}

async function signup(label: string, platform: "ios" | "android"): Promise<AuthResponse> {
  return expectJson<AuthResponse>("/v2/auth/signup", {
    method: "POST",
    body: JSON.stringify({
      email: `${emailPrefix}+${label}-${runId}@example.com`,
      password,
      displayName: `Smoke ${label} ${runId}`,
      device: {
        platform,
        deviceName: `smoke-${platform}-${label}`
      }
    })
  });
}

async function login(email: string, platform: "ios" | "android"): Promise<AuthResponse> {
  return expectJson<AuthResponse>("/v2/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      device: {
        platform,
        deviceName: `smoke-login-${platform}`
      }
    })
  });
}

async function authedJson<T>(
  path: string,
  token: string,
  init: RequestInit,
  assertBody: (body: T) => boolean = () => true
): Promise<T> {
  return expectJson<T>(path, withAuth(init, token), assertBody);
}

async function expectJson<T>(
  path: string,
  init: RequestInit,
  assertBody: (body: T) => boolean = () => true
): Promise<T> {
  const response = await fetch(urlFor(path), withJson(init));
  const text = await response.text();
  const body = parseJson<T>(text, path);

  if (!response.ok || !assertBody(body)) {
    throw new Error(`Smoke request failed: ${init.method ?? "GET"} ${path} -> ${response.status} ${text}`);
  }

  return body;
}

async function authedBytes(path: string, token: string, expectedLength: number): Promise<void> {
  const response = await fetch(urlFor(path), withAuth({ method: "GET" }, token));
  const bytes = Buffer.from(await response.arrayBuffer());

  if (!response.ok || bytes.length !== expectedLength) {
    throw new Error(`Smoke media download failed: GET ${path} -> ${response.status}, ${bytes.length} bytes`);
  }
}

async function expectStatus(path: string, token: string, expectedStatus: number): Promise<void> {
  const response = await fetch(urlFor(path), withAuth({ method: "GET" }, token));

  if (response.status !== expectedStatus) {
    throw new Error(`Expected ${path} to return ${expectedStatus}, got ${response.status}`);
  }
}

function withJson(init: RequestInit): RequestInit {
  return {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {})
    }
  };
}

function withAuth(init: RequestInit, token: string): RequestInit {
  return {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {})
    }
  };
}

function urlFor(path: string): string {
  return new URL(path, baseUrl).toString();
}

function parseJson<T>(text: string, path: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Expected JSON from ${path}, received: ${text}`);
  }
}

function hasIceServers(body: CallResponse): boolean {
  return Array.isArray(body.iceServers) && body.iceServers.length > 0;
}

function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function readRequired(key: string): string {
  const value = process.env[key]?.trim();

  if (value === undefined || value.length === 0) {
    throw new Error(`${key} is required`);
  }

  return value;
}

function readRequiredUrl(key: string): string {
  const value = readRequired(key);
  const parsed = new URL(value);
  parsed.pathname = parsed.pathname.endsWith("/") ? parsed.pathname : `${parsed.pathname}/`;

  return parsed.toString();
}

function logStep(name: string): void {
  console.log(`smoke: ${name}`);
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
