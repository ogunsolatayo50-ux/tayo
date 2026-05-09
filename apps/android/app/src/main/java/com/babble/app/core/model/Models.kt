package com.babble.app.core.model

import com.google.gson.annotations.SerializedName

// ─── Auth ────────────────────────────────────────────────────────────────────

data class AuthResponse(
    @SerializedName("accessToken") val accessToken: String,
    @SerializedName("refreshToken") val refreshToken: String,
    @SerializedName("user") val user: User
)

data class TokenResponse(
    @SerializedName("accessToken") val accessToken: String,
    @SerializedName("refreshToken") val refreshToken: String
)

data class OtpResponse(
    @SerializedName("message") val message: String,
    @SerializedName("expiresIn") val expiresIn: Int?
)

// ─── Requests ────────────────────────────────────────────────────────────────

data class LoginRequest(
    @SerializedName("identifier") val identifier: String,
    @SerializedName("password") val password: String? = null
)

data class SignupRequest(
    @SerializedName("fullName") val fullName: String,
    @SerializedName("phoneNumber") val phoneNumber: String,
    @SerializedName("username") val username: String? = null,
    @SerializedName("password") val password: String? = null
)

data class OtpSendRequest(@SerializedName("phoneNumber") val phoneNumber: String)
data class OtpVerifyRequest(
    @SerializedName("phoneNumber") val phoneNumber: String,
    @SerializedName("otp") val otp: String
)
data class RefreshRequest(
    @SerializedName("userId") val userId: String,
    @SerializedName("refreshToken") val refreshToken: String
)

// ─── User ────────────────────────────────────────────────────────────────────

data class User(
    @SerializedName("id") val id: String,
    @SerializedName("fullName") val fullName: String,
    @SerializedName("phoneNumber") val phoneNumber: String,
    @SerializedName("username") val username: String?,
    @SerializedName("avatarUrl") val avatarUrl: String?,
    @SerializedName("bio") val bio: String?,
    @SerializedName("settings") val settings: UserSettings?
)

data class UserSettings(
    @SerializedName("languageCode") val languageCode: String = "en",
    @SerializedName("themeCode") val themeCode: String = "system",
    @SerializedName("notificationsEnabled") val notificationsEnabled: Boolean = true,
    @SerializedName("statusType") val statusType: String = "AVAILABLE",
    @SerializedName("statusEmoji") val statusEmoji: String? = "🟢"
)

data class UpdateProfileRequest(
    @SerializedName("fullName") val fullName: String?,
    @SerializedName("username") val username: String?,
    @SerializedName("bio") val bio: String?
)

data class UpdateSettingsRequest(
    @SerializedName("languageCode") val languageCode: String?,
    @SerializedName("themeCode") val themeCode: String?,
    @SerializedName("notificationsEnabled") val notificationsEnabled: Boolean?
)

data class BabbleUser(
    @SerializedName("id") val id: String,
    @SerializedName("fullName") val fullName: String,
    @SerializedName("phoneNumber") val phoneNumber: String,
    @SerializedName("username") val username: String?,
    @SerializedName("avatarUrl") val avatarUrl: String?,
    @SerializedName("bio") val bio: String?
)

// ─── Chat ────────────────────────────────────────────────────────────────────

data class Chat(
    @SerializedName("id") val id: String,
    @SerializedName("name") val name: String,
    @SerializedName("isGroup") val isGroup: Boolean,
    @SerializedName("lastMessage") val lastMessage: String?,
    @SerializedName("lastMessageAt") val lastMessageAt: String?,
    @SerializedName("members") val members: List<ChatMember>,
    @SerializedName("unreadCount") val unreadCount: Int?
)

data class ChatMember(
    @SerializedName("id") val id: String,
    @SerializedName("userId") val userId: String,
    @SerializedName("role") val role: String,
    @SerializedName("user") val user: ChatMemberUser?
)

data class ChatMemberUser(
    @SerializedName("id") val id: String,
    @SerializedName("fullName") val fullName: String,
    @SerializedName("avatarUrl") val avatarUrl: String?,
    @SerializedName("phoneNumber") val phoneNumber: String?
)

data class CreateChatRequest(
    @SerializedName("name") val name: String,
    @SerializedName("isGroup") val isGroup: Boolean,
    @SerializedName("members") val members: List<String>
)

// ─── Message ─────────────────────────────────────────────────────────────────

data class Message(
    @SerializedName("id") val id: String,
    @SerializedName("chatId") val chatId: String,
    @SerializedName("senderId") val senderId: String?,
    @SerializedName("sender") val sender: String,
    @SerializedName("content") val content: String,
    @SerializedName("type") val type: String,
    @SerializedName("mediaStorageKey") val mediaStorageKey: String?,
    @SerializedName("mediaMimeType") val mediaMimeType: String?,
    @SerializedName("mediaSize") val mediaSize: Int?,
    @SerializedName("isSeen") val isSeen: Boolean,
    @SerializedName("isDeleted") val isDeleted: Boolean,
    @SerializedName("createdAt") val createdAt: String,
    @SerializedName("reactions") val reactions: List<MessageReaction>,
    @SerializedName("receipts") val receipts: List<MessageReceipt>
) {
    val isVoice get() = type == "voice"
    val isMedia get() = type in listOf("image", "video", "file")
}

data class MessageReaction(
    @SerializedName("id") val id: String,
    @SerializedName("userId") val userId: String,
    @SerializedName("emoji") val emoji: String
)

data class MessageReceipt(
    @SerializedName("id") val id: String,
    @SerializedName("userId") val userId: String,
    @SerializedName("readAt") val readAt: String?
)

data class PaginatedMessages(
    @SerializedName("messages") val messages: List<Message>,
    @SerializedName("nextCursor") val nextCursor: String?,
    @SerializedName("hasMore") val hasMore: Boolean
)

data class SendMessageRequest(
    @SerializedName("chatId") val chatId: String,
    @SerializedName("content") val content: String,
    @SerializedName("type") val type: String = "text"
)

data class ReactionRequest(@SerializedName("emoji") val emoji: String)

// ─── Story ───────────────────────────────────────────────────────────────────

data class Story(
    @SerializedName("id") val id: String,
    @SerializedName("ownerId") val ownerId: String,
    @SerializedName("mediaUrl") val mediaUrl: String,
    @SerializedName("mediaType") val mediaType: String,
    @SerializedName("caption") val caption: String?,
    @SerializedName("createdAt") val createdAt: String,
    @SerializedName("expiresAt") val expiresAt: String,
    @SerializedName("viewCount") val viewCount: Int,
    @SerializedName("user") val user: StoryUser?
)

data class StoryUser(
    @SerializedName("id") val id: String,
    @SerializedName("fullName") val fullName: String,
    @SerializedName("avatarUrl") val avatarUrl: String?
)

// ─── Contact ─────────────────────────────────────────────────────────────────

data class Contact(
    @SerializedName("id") val id: String,
    @SerializedName("name") val name: String,
    @SerializedName("phoneNumber") val phoneNumber: String,
    @SerializedName("contactUserId") val contactUserId: String?,
    @SerializedName("inviteStatus") val inviteStatus: String,
    @SerializedName("contactUser") val contactUser: ContactBabbleUser?
) {
    val isOnBabble get() = contactUserId != null
}

data class ContactBabbleUser(
    @SerializedName("id") val id: String,
    @SerializedName("fullName") val fullName: String,
    @SerializedName("avatarUrl") val avatarUrl: String?
)

data class SyncContactsRequest(@SerializedName("contacts") val contacts: List<Map<String, String>>)
data class SyncContactsResponse(
    @SerializedName("total") val total: Int,
    @SerializedName("onBabble") val onBabble: Int,
    @SerializedName("contacts") val contacts: List<Contact>
)

// ─── Call ────────────────────────────────────────────────────────────────────

data class CallSession(
    @SerializedName("callId") val callId: String,
    @SerializedName("chatId") val chatId: String,
    @SerializedName("callerId") val callerId: String,
    @SerializedName("receiverId") val receiverId: String,
    @SerializedName("callType") val callType: String,
    @SerializedName("status") val status: String
)

data class CreateCallRequest(
    @SerializedName("chatId") val chatId: String,
    @SerializedName("receiverId") val receiverId: String,
    @SerializedName("callType") val callType: String
)
