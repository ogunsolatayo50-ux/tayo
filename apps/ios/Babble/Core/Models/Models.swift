import Foundation

// MARK: - User

struct User: Codable, Identifiable, Equatable {
    let id: String
    var fullName: String
    let phoneNumber: String
    var username: String?
    var avatarUrl: String?
    var bio: String?
    var settings: UserSettings?
    let createdAt: Date?

    static func == (lhs: User, rhs: User) -> Bool { lhs.id == rhs.id }
}

struct UserSettings: Codable {
    var languageCode: String
    var themeCode: String
    var notificationsEnabled: Bool
    var statusType: String
    var statusEmoji: String?
    var lastSeenPrivacy: String
    var profilePhotoPrivacy: String
}

// MARK: - Chat

struct Chat: Codable, Identifiable {
    let id: String
    var name: String
    let isGroup: Bool
    var lastMessage: String?
    var lastMessageAt: Date?
    var members: [ChatMember]
    var unreadCount: Int?

    var displayName: String { name }
    var otherMembers: [ChatMember] { members.filter { $0.userId != UserStore.shared.currentUserId } }
}

struct ChatMember: Codable, Identifiable {
    let id: String
    let chatId: String
    let userId: String
    let role: String
    var user: ChatMemberUser?
}

struct ChatMemberUser: Codable, Identifiable {
    let id: String
    let fullName: String
    var avatarUrl: String?
    let phoneNumber: String?
}

// MARK: - Message

struct Message: Codable, Identifiable {
    let id: String
    let chatId: String
    let senderId: String?
    let sender: String
    var content: String
    let type: MessageType
    var mediaStorageKey: String?
    var mediaMimeType: String?
    var mediaSize: Int?
    var fileName: String?
    let createdAt: Date
    var editedAt: Date?
    var isDeleted: Bool
    var isSeen: Bool
    var reactions: [MessageReaction]
    var receipts: [MessageReceipt]

    var isVoice: Bool { type == .voice }
    var isMedia: Bool { [.image, .video, .file].contains(type) }
}

enum MessageType: String, Codable {
    case text, image, video, audio, voice, file, system
}

struct MessageReaction: Codable, Identifiable {
    let id: String
    let messageId: String
    let userId: String
    let emoji: String
    let createdAt: Date
}

struct MessageReceipt: Codable, Identifiable {
    let id: String
    let userId: String
    var deliveredAt: Date?
    var readAt: Date?
}

// MARK: - Story

struct Story: Codable, Identifiable {
    let id: String
    let ownerId: String
    var mediaUrl: String
    let mediaType: String
    var caption: String?
    let createdAt: Date
    let expiresAt: Date
    var viewCount: Int
    var user: StoryUser?
}

struct StoryUser: Codable, Identifiable {
    let id: String
    let fullName: String
    var avatarUrl: String?
}

// MARK: - Contact

struct Contact: Codable, Identifiable {
    let id: String
    let name: String
    let phoneNumber: String
    var contactUserId: String?
    var inviteStatus: String
    var contactUser: ContactBabbleUser?

    var isOnBabble: Bool { contactUserId != nil }
}

struct ContactBabbleUser: Codable, Identifiable {
    let id: String
    let fullName: String
    var avatarUrl: String?
    let username: String?
}

// MARK: - Auth Responses

struct AuthResponse: Codable {
    let accessToken: String
    let refreshToken: String
    let user: User
}

struct OTPResponse: Codable {
    let message: String
    let expiresIn: Int?
}

struct OTPVerifyResponse: Codable {
    let verified: Bool
}

// MARK: - Pagination

struct PaginatedMessages: Codable {
    let messages: [Message]
    let nextCursor: String?
    let hasMore: Bool
}

// MARK: - Call

struct CallSession: Codable {
    let callId: String
    let chatId: String
    let callerId: String
    let receiverId: String
    let callType: String
    let status: String
    let expiresAt: Date
}

struct CallSignalPayload: Codable {
    let callId: String
    let chatId: String
    let callType: String
    let fromUserId: String
    let fromUserName: String
    let toUserId: String
    var signal: String?
}

// MARK: - User Store (lightweight current user accessor)

final class UserStore {
    static let shared = UserStore()
    private init() {}
    var currentUserId: String? { try? KeychainTokenStore.shared.getAccessToken().isEmpty == false ? UserDefaults.standard.string(forKey: "babble.userId") : nil }
}
