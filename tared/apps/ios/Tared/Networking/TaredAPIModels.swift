import Foundation

enum TaredDevicePlatform: String, Codable {
    case ios
    case android
}

enum TaredMessageKind: String, Codable {
    case text
    case voice
    case gif
    case image
    case system
}

enum TaredMediaKind: String, Codable {
    case voice
    case gif
    case storyImage = "story_image"
    case avatar
}

enum TaredCallState: String, Codable {
    case ringing
    case accepted
    case rejected
    case ended
    case expired
}

enum TaredCallMediaMode: String, Codable {
    case audio
    case video
}

enum TaredEncryptionMode: String, Codable {
    case alphaPlaintext = "alpha_plaintext"
    case e2eeV1 = "e2ee_v1"
}

struct TaredUser: Codable, Identifiable, Hashable {
    let id: String
    let email: String
    let displayName: String
    let avatarMediaId: String?
    let themePreference: String?
    let frameOptionId: String?
}

struct TaredDevice: Codable, Identifiable, Hashable {
    let id: String
    let platform: TaredDevicePlatform
    let deviceName: String
    let pushToken: String?
    let lastSeenAt: String?
    let createdAt: String
}

struct TaredSession: Codable, Hashable {
    let token: String
    let expiresAt: String
}

struct TaredAuthResponse: Codable {
    let user: TaredUser
    let session: TaredSession
    let device: TaredDevice
}

struct TaredMeResponse: Codable {
    let user: TaredUser
    let profile: TaredProfile
    let devices: [TaredDevice]
}

struct TaredProfile: Codable, Hashable {
    let displayName: String
    let avatarMediaId: String?
    let themePreference: String?
    let frameOptionId: String?
}

struct TaredUserSearchResponse: Codable {
    let users: [TaredUser]
}

struct TaredConversationResponse: Codable {
    let conversation: TaredConversation
}

struct TaredConversationListResponse: Codable {
    let conversations: [TaredConversation]
}

struct TaredConversation: Codable, Identifiable, Hashable {
    let id: String
    let type: String
    let participants: [TaredConversationParticipant]
    let createdAt: String
    let updatedAt: String
    let lastMessage: TaredMessage?
}

struct TaredConversationParticipant: Codable, Hashable {
    let userId: String
    let displayName: String
}

struct TaredMessageListResponse: Codable {
    let messages: [TaredMessage]
    let page: TaredPage
}

struct TaredPage: Codable, Hashable {
    let limit: Int
    let hasMore: Bool
}

struct TaredMessageResponse: Codable {
    let message: TaredMessage
}

struct TaredMessage: Codable, Identifiable, Hashable {
    let id: String
    let conversationId: String
    let senderUserId: String
    let senderDeviceId: String?
    let clientMessageId: String
    let kind: TaredMessageKind
    let body: TaredMessageBody?
    let attachment: TaredAttachmentReference?
    let encryption: TaredEncryptionDescriptor
    let createdAt: String
    let reactions: [TaredReaction]
}

struct TaredMessageBody: Codable, Hashable {
    let text: String?
}

struct TaredAttachmentReference: Codable, Hashable {
    let id: String
}

struct TaredEncryptionDescriptor: Codable, Hashable {
    let mode: TaredEncryptionMode
    let version: Int
}

struct TaredReaction: Codable, Identifiable, Hashable {
    let id: String
    let emoji: String
    let userId: String
    let createdAt: String
}

struct TaredMediaSummary: Codable, Identifiable, Hashable {
    let id: String
    let ownerUserId: String
    let conversationId: String?
    let kind: TaredMediaKind
    let fileName: String
    let mimeType: String
    let byteSize: Int
    let durationMs: Int?
    let width: Int?
    let height: Int?
    let encryption: TaredMediaEncryption
    let isComplete: Bool
    let createdAt: String
}

struct TaredMediaEncryption: Codable, Hashable {
    let mode: TaredEncryptionMode
    let keyRef: String?
}

struct TaredMediaUploadIntent: Codable, Hashable {
    let id: String
    let mediaId: String
    let method: String
    let completePath: String
}

struct TaredMediaUploadResponse: Codable {
    let upload: TaredMediaUploadIntent
    let media: TaredMediaSummary
}

struct TaredMediaCompleteResponse: Codable {
    let media: TaredMediaSummary
}

struct TaredReactionResponse: Codable {
    let reaction: TaredReaction
}

struct TaredStory: Codable, Identifiable, Hashable {
    let id: String
    let userId: String
    let displayName: String?
    let mediaId: String
    let media: TaredMediaSummary?
    let captionAlpha: String?
    let createdAt: String
    let expiresAt: String
    let deletedAt: String?
}

struct TaredStoryResponse: Codable {
    let story: TaredStory
}

struct TaredStoriesFeedResponse: Codable {
    let stories: [TaredStory]
}

struct TaredFrameOption: Codable, Identifiable, Hashable {
    let id: String
    let key: String
    let displayName: String
    let themeFamily: String
    let isEnabled: Bool
}

struct TaredFramesResponse: Codable {
    let frames: [TaredFrameOption]
}

struct TaredProfileUpdateResponse: Codable {
    let user: TaredUser
}

struct TaredFrameSetResponse: Codable {
    let user: TaredUser
    let frame: TaredFrameOption
}

struct TaredIceServer: Codable, Hashable {
    let urls: [String]
    let username: String?
    let credential: String?
}

struct TaredCallSummary: Codable, Identifiable, Hashable {
    let id: String
    let conversationId: String
    let callerUserId: String
    let calleeUserId: String
    let state: TaredCallState
    let mediaMode: TaredCallMediaMode
    let createdAt: String
    let acceptedAt: String?
    let rejectedAt: String?
    let endedAt: String?
    let expiresAt: String
    let endedReason: String?
}

struct TaredCallResponse: Codable {
    let call: TaredCallSummary
    let iceServers: [TaredIceServer]
}

struct TaredCallMutationResponse: Codable {
    let call: TaredCallSummary
}

struct TaredSessionDescription: Codable, Hashable {
    let type: String
    let sdp: String
}

struct TaredIceCandidate: Codable, Hashable {
    let candidate: String
    let sdpMid: String?
    let sdpMLineIndex: Int?
}

struct TaredRealtimeCallRingingPayload: Codable {
    let call: TaredCallSummary
}

struct TaredRealtimeCallAcceptedPayload: Codable {
    let callId: String
    let acceptedByUserId: String
    let state: TaredCallState?
}

struct TaredRealtimeCallRejectedPayload: Codable {
    let callId: String
    let rejectedByUserId: String
    let reason: String?
}

struct TaredRealtimeCallEndedPayload: Codable {
    let callId: String
    let endedByUserId: String
    let reason: String?
}

struct TaredRealtimeCallDescriptionPayload: Codable {
    let callId: String
    let targetUserId: String?
    let fromUserId: String?
    let type: String
    let sdp: String
    let call: TaredCallSummary?
}

struct TaredRealtimeCallIceCandidatePayload: Codable {
    let callId: String
    let targetUserId: String?
    let fromUserId: String?
    let candidate: TaredIceCandidate
    let call: TaredCallSummary?
}

struct TaredRealtimeCallMediaStatePayload: Codable {
    let callId: String
    let targetUserId: String?
    let fromUserId: String?
    let audioMuted: Bool
    let cameraEnabled: Bool
    let call: TaredCallSummary?
}

struct TaredRealtimeMessageCreatedPayload: Codable {
    let conversationId: String
    let message: TaredMessage
}

struct TaredTypingUpdatedPayload: Codable {
    let conversationId: String
    let userId: String
    let isTyping: Bool
}

extension TaredConversation {
    func title(for currentUserId: String?) -> String {
        participants
            .first { $0.userId != currentUserId }?
            .displayName ?? "Direct chat"
    }
}
