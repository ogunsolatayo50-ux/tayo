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
  attachment: { id: TaredId } | MediaSummary | null;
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

export interface MediaSummary {
  id: TaredId;
  ownerUserId: TaredId;
  conversationId: TaredId | null;
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  byteSize: number;
  durationMs: number | null;
  width: number | null;
  height: number | null;
  encryption: {
    mode: EncryptionMode;
    keyRef: string | null;
  };
  isComplete: boolean;
  createdAt: IsoTimestamp;
}

export interface CreateMediaUploadRequest {
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  byteSize: number;
  conversationId?: TaredId;
  durationMs?: number;
  width?: number;
  height?: number;
  sha256?: string;
}

export interface CompleteMediaUploadRequest {
  dataBase64: string;
  sha256?: string;
}

export interface CreateStoryRequest {
  mediaId: TaredId;
  captionAlpha?: string;
}

export interface StorySummary {
  id: TaredId;
  userId: TaredId;
  displayName: string | null;
  mediaId: TaredId;
  media: MediaSummary | null;
  captionAlpha: string | null;
  createdAt: IsoTimestamp;
  expiresAt: IsoTimestamp;
  deletedAt: IsoTimestamp | null;
}

export interface UpdateProfileRequest {
  displayName?: string;
  avatarMediaId?: TaredId | null;
  themePreference?: string | null;
}

export interface FrameOptionSummary {
  id: TaredId;
  key: string;
  displayName: string;
  themeFamily: string;
  isEnabled: boolean;
}

export interface SetProfileFrameRequest {
  frameOptionId: TaredId;
}

export interface IceServerSummary {
  urls: string[];
  username?: string;
  credential?: string;
}

export interface CallSummary {
  id: TaredId;
  conversationId: TaredId;
  callerUserId: TaredId;
  calleeUserId: TaredId;
  state: CallState;
  mediaMode: CallMediaMode;
  createdAt: IsoTimestamp;
  acceptedAt: IsoTimestamp | null;
  rejectedAt: IsoTimestamp | null;
  endedAt: IsoTimestamp | null;
  expiresAt: IsoTimestamp;
  endedReason: string | null;
}

export interface CreateCallRequest {
  conversationId: TaredId;
  targetUserId?: TaredId;
  mediaMode: CallMediaMode;
}

export interface CallResponse {
  call: CallSummary;
  iceServers: IceServerSummary[];
}

export interface CallMutationResponse {
  call: CallSummary;
}

export interface CallSignalBasePayload {
  callId: TaredId;
  targetUserId?: TaredId;
}

export interface CallDescriptionPayload extends CallSignalBasePayload {
  type: "offer" | "answer";
  sdp: string;
}

export interface CallIceCandidatePayload extends CallSignalBasePayload {
  candidate: {
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  };
}

export interface CallMediaStatePayload extends CallSignalBasePayload {
  audioMuted: boolean;
  cameraEnabled: boolean;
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
