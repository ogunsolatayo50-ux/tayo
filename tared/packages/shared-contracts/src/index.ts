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
