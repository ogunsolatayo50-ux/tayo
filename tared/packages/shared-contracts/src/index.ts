export type TaredId = string;
export type IsoTimestamp = string;

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
  };
}

export interface HealthResponse {
  status: "ok";
  version: "tared-alpha";
  time: IsoTimestamp;
}

export type DevicePlatform = "ios" | "android";
export type ConversationType = "direct";
export type MessageKind = "text" | "voice" | "gif" | "image" | "system";
export type EncryptionMode = "alpha_plaintext" | "e2ee_v1";
export type MediaKind = "voice" | "gif" | "story_image" | "avatar";
export type CallState = "ringing" | "accepted" | "rejected" | "ended" | "expired";
export type CallMediaMode = "audio" | "video";

export interface MessageEncryptionDescriptor {
  mode: EncryptionMode;
  version: number;
}

export interface DeviceSummary {
  id: TaredId;
  platform: DevicePlatform;
  deviceName: string;
  pushToken: string | null;
  lastSeenAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
}

export interface UserSummary {
  id: TaredId;
  email: string;
  displayName: string;
  avatarMediaId: string | null;
  themePreference: string | null;
  frameOptionId: string | null;
}

export interface SessionSummary {
  token: string;
  expiresAt: IsoTimestamp;
}

export interface AuthResponse {
  user: UserSummary;
  session: SessionSummary;
  device: DeviceSummary;
}

export interface AuthDeviceInput {
  platform: DevicePlatform;
  deviceName: string;
  pushToken?: string | null;
}

export interface SignupRequest {
  email: string;
  password: string;
  displayName: string;
  device: AuthDeviceInput;
}

export interface LoginRequest {
  email: string;
  password: string;
  device: AuthDeviceInput;
}

export interface ConversationParticipantSummary {
  userId: TaredId;
  displayName: string;
}

export interface ConversationSummary {
  id: TaredId;
  type: ConversationType;
  participants: ConversationParticipantSummary[];
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
  lastMessage: MessageEnvelope | null;
}

export interface DirectConversationRequest {
  participantUserId: TaredId;
}

export interface MessageEnvelope {
  id: TaredId;
  conversationId: TaredId;
  senderUserId: TaredId;
  senderDeviceId: TaredId | null;
  clientMessageId: string;
  kind: MessageKind;
  body: Record<string, unknown> | null;
  attachment: { id: TaredId } | null;
  encryption: MessageEncryptionDescriptor;
  createdAt: IsoTimestamp;
  reactions: MessageReactionSummary[];
}

export interface MessageReactionSummary {
  id: TaredId;
  emoji: string;
  userId: TaredId;
  createdAt: IsoTimestamp;
}

export interface SendMessageRequest {
  clientMessageId: string;
  kind: MessageKind;
  body?: Record<string, unknown>;
  attachmentId?: TaredId;
  encryption: MessageEncryptionDescriptor;
}

export interface RealtimeReadyPayload {
  userId: TaredId;
  deviceId: TaredId;
  connectedAt: IsoTimestamp;
}

export interface RealtimeMessageCreatedPayload {
  conversationId: TaredId;
  message: MessageEnvelope;
}
