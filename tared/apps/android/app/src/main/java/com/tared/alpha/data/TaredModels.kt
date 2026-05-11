package com.tared.alpha.data

data class TaredUser(
    val id: String,
    val email: String,
    val displayName: String,
    val avatarMediaId: String?,
    val themePreference: String?,
    val frameOptionId: String?,
)

data class TaredDevice(
    val id: String,
    val platform: String,
    val deviceName: String,
    val pushToken: String?,
    val lastSeenAt: String?,
    val createdAt: String,
)

data class TaredSession(
    val token: String,
    val expiresAt: String,
)

data class TaredAuthResponse(
    val user: TaredUser,
    val session: TaredSession,
    val device: TaredDevice,
)

data class TaredProfile(
    val displayName: String,
    val avatarMediaId: String?,
    val themePreference: String?,
    val frameOptionId: String?,
)

data class TaredMeResponse(
    val user: TaredUser,
    val profile: TaredProfile,
    val devices: List<TaredDevice>,
)

data class TaredConversationParticipant(
    val userId: String,
    val displayName: String,
)

data class TaredConversation(
    val id: String,
    val type: String,
    val participants: List<TaredConversationParticipant>,
    val createdAt: String,
    val updatedAt: String,
    val lastMessage: TaredMessage?,
) {
    fun titleFor(currentUserId: String?): String =
        participants.firstOrNull { it.userId != currentUserId }?.displayName ?: "Direct chat"
}

data class TaredMessage(
    val id: String,
    val conversationId: String,
    val senderUserId: String,
    val senderDeviceId: String?,
    val clientMessageId: String,
    val kind: String,
    val text: String?,
    val attachmentId: String?,
    val encryptionMode: String,
    val encryptionVersion: Int,
    val createdAt: String,
    val reactions: List<TaredReaction>,
)

data class TaredReaction(
    val id: String,
    val emoji: String,
    val userId: String,
    val createdAt: String,
)

data class TaredMediaSummary(
    val id: String,
    val ownerUserId: String,
    val conversationId: String?,
    val kind: String,
    val fileName: String,
    val mimeType: String,
    val byteSize: Int,
    val durationMs: Int?,
    val width: Int?,
    val height: Int?,
    val encryptionMode: String,
    val encryptionKeyRef: String?,
    val isComplete: Boolean,
    val createdAt: String,
)

data class TaredMediaUploadIntent(
    val id: String,
    val mediaId: String,
    val method: String,
    val completePath: String,
)

data class TaredMediaUploadResponse(
    val upload: TaredMediaUploadIntent,
    val media: TaredMediaSummary,
)

data class TaredStory(
    val id: String,
    val userId: String,
    val displayName: String?,
    val mediaId: String,
    val media: TaredMediaSummary?,
    val captionAlpha: String?,
    val createdAt: String,
    val expiresAt: String,
    val deletedAt: String?,
)

data class TaredFrameOption(
    val id: String,
    val key: String,
    val displayName: String,
    val themeFamily: String,
    val isEnabled: Boolean,
)

data class TaredRealtimeMessageCreatedPayload(
    val conversationId: String,
    val message: TaredMessage,
)

data class TaredTypingUpdatedPayload(
    val conversationId: String,
    val userId: String,
    val isTyping: Boolean,
)
