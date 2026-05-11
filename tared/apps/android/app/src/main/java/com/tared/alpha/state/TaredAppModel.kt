package com.tared.alpha.state

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Base64
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.tared.alpha.data.TaredApiClient
import com.tared.alpha.data.TaredAuthResponse
import com.tared.alpha.data.TaredConversation
import com.tared.alpha.data.TaredFrameOption
import com.tared.alpha.data.TaredMessage
import com.tared.alpha.data.TaredSessionStore
import com.tared.alpha.data.TaredStory
import com.tared.alpha.data.TaredUser
import com.tared.alpha.realtime.TaredRealtimeClient
import java.util.UUID

class TaredAppModel(context: Context) {
    var currentUser by mutableStateOf<TaredUser?>(null)
        private set
    var conversations by mutableStateOf<List<TaredConversation>>(emptyList())
        private set
    var userSearchResults by mutableStateOf<List<TaredUser>>(emptyList())
        private set
    var isLoading by mutableStateOf(false)
        private set
    var errorMessage by mutableStateOf<String?>(null)
        private set
    var realtimeStatus by mutableStateOf("Disconnected")
        private set
    var stories by mutableStateOf<List<TaredStory>>(emptyList())
        private set
    var frames by mutableStateOf<List<TaredFrameOption>>(emptyList())
        private set

    val messagesByConversation = mutableStateMapOf<String, List<TaredMessage>>()
    val mediaDataById = mutableStateMapOf<String, ByteArray>()

    private val apiClient = TaredApiClient()
    private val sessionStore = TaredSessionStore(context.applicationContext)
    private val realtimeClient = TaredRealtimeClient(apiClient.realtimeUrl)
    private val mainHandler = Handler(Looper.getMainLooper())
    private var currentDeviceId: String? = null

    val isAuthenticated: Boolean
        get() = currentUser != null && apiClient.accessToken != null

    init {
        bindRealtime()
    }

    suspend fun restoreSession() {
        val stored = sessionStore.load() ?: return
        apiClient.accessToken = stored.token
        currentDeviceId = stored.deviceId
        loadCurrentUser()
        stored.deviceId?.let { connectRealtime(stored.token, it) }
    }

    suspend fun signup(email: String, password: String, displayName: String) {
        perform {
            applyAuth(apiClient.signup(email, password, displayName))
            refreshConversations()
        }
    }

    suspend fun login(email: String, password: String) {
        perform {
            applyAuth(apiClient.login(email, password))
            refreshConversations()
        }
    }

    suspend fun logout() {
        perform {
            runCatching { apiClient.logout() }
            realtimeClient.disconnect()
            apiClient.accessToken = null
            sessionStore.clear()
            currentUser = null
            currentDeviceId = null
            conversations = emptyList()
            userSearchResults = emptyList()
            messagesByConversation.clear()
            mediaDataById.clear()
            stories = emptyList()
            frames = emptyList()
            realtimeStatus = "Disconnected"
        }
    }

    suspend fun loadCurrentUser() {
        perform {
            val response = apiClient.me()
            currentUser = response.user
            currentDeviceId = response.devices.firstOrNull()?.id ?: currentDeviceId
        }
    }

    suspend fun refreshConversations() {
        perform {
            conversations = apiClient.conversations()
        }
    }

    suspend fun searchUsers(query: String) {
        val trimmed = query.trim()
        if (trimmed.length < 2) {
            userSearchResults = emptyList()
            return
        }

        perform {
            userSearchResults = apiClient.searchUsers(trimmed)
        }
    }

    suspend fun createDirectConversation(user: TaredUser) {
        perform {
            upsertConversation(apiClient.createDirectConversation(user.id))
            userSearchResults = emptyList()
        }
    }

    suspend fun loadMessages(conversationId: String) {
        perform {
            val messages = apiClient.messages(conversationId)
            messagesByConversation[conversationId] = messages
            realtimeClient.joinConversation(conversationId)
            prefetchAttachmentMedia(messages)
        }
    }

    fun leaveConversation(conversationId: String) {
        realtimeClient.leaveConversation(conversationId)
    }

    suspend fun sendText(text: String, conversationId: String) {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return

        perform {
            appendMessage(apiClient.sendTextMessage(conversationId, trimmed))
            refreshConversations()
        }
    }

    suspend fun sendVoicePlaceholder(durationMs: Int, conversationId: String) {
        val bytes = TaredAlphaMediaSamples.voicePlaceholderData
        perform {
            val upload = apiClient.createMediaUpload(
                kind = "voice",
                fileName = "tared-voice-${UUID.randomUUID()}.m4a",
                mimeType = "audio/mp4",
                byteSize = bytes.size,
                conversationId = conversationId,
                durationMs = durationMs.coerceAtLeast(1_000),
            )
            val media = apiClient.completeMediaUpload(upload.upload.id, bytes)
            mediaDataById[media.id] = bytes
            appendMessage(apiClient.sendVoiceMessage(conversationId, media.id))
            refreshConversations()
        }
    }

    suspend fun sendSampleGif(conversationId: String) {
        val bytes = TaredAlphaMediaSamples.gifData
        perform {
            val upload = apiClient.createMediaUpload(
                kind = "gif",
                fileName = "tared-alpha-reaction.gif",
                mimeType = "image/gif",
                byteSize = bytes.size,
                conversationId = conversationId,
                width = 1,
                height = 1,
            )
            val media = apiClient.completeMediaUpload(upload.upload.id, bytes)
            mediaDataById[media.id] = bytes
            appendMessage(apiClient.sendGifMessage(conversationId, media.id))
            refreshConversations()
        }
    }

    suspend fun addReaction(messageId: String, emoji: String) {
        perform {
            upsertReaction(apiClient.addReaction(messageId, emoji), messageId)
        }
    }

    suspend fun removeReaction(messageId: String, reactionId: String) {
        perform {
            apiClient.removeReaction(messageId, reactionId)
            removeReactionLocally(messageId, reactionId)
        }
    }

    suspend fun loadMedia(mediaId: String) {
        if (mediaDataById.containsKey(mediaId)) return

        try {
            mediaDataById[mediaId] = apiClient.mediaData(mediaId)
        } catch (error: Throwable) {
            errorMessage = error.localizedMessage ?: "Media could not be loaded"
        }
    }

    suspend fun refreshStories() {
        perform {
            stories = apiClient.storiesFeed()
            prefetchStoryMedia(stories)
        }
    }

    suspend fun createSampleStory(caption: String?) {
        val bytes = TaredAlphaMediaSamples.storyImageData
        perform {
            val upload = apiClient.createMediaUpload(
                kind = "story_image",
                fileName = "tared-story-${UUID.randomUUID()}.png",
                mimeType = "image/png",
                byteSize = bytes.size,
                width = 1,
                height = 1,
            )
            val media = apiClient.completeMediaUpload(upload.upload.id, bytes)
            mediaDataById[media.id] = bytes
            val story = apiClient.createStory(media.id, caption)
            stories = listOf(story) + stories.filterNot { it.id == story.id }
        }
    }

    suspend fun deleteStory(story: TaredStory) {
        perform {
            apiClient.deleteStory(story.id)
            stories = stories.filterNot { it.id == story.id }
        }
    }

    suspend fun updateProfile(displayName: String, themePreference: String?) {
        val trimmed = displayName.trim()
        if (trimmed.isEmpty()) return

        perform {
            currentUser = apiClient.updateProfile(trimmed, themePreference)
        }
    }

    suspend fun loadFrames() {
        perform {
            frames = apiClient.frames()
        }
    }

    suspend fun setFrame(frame: TaredFrameOption) {
        perform {
            val result = apiClient.setFrame(frame.id)
            currentUser = result.first
            frames = frames.map { if (it.id == result.second.id) result.second else it }
        }
    }

    fun typingStarted(conversationId: String) {
        realtimeClient.typingStarted(conversationId)
    }

    fun typingStopped(conversationId: String) {
        realtimeClient.typingStopped(conversationId)
    }

    private fun applyAuth(response: TaredAuthResponse) {
        apiClient.accessToken = response.session.token
        currentUser = response.user
        currentDeviceId = response.device.id
        sessionStore.save(response.session.token, response.user.id, response.device.id)
        connectRealtime(response.session.token, response.device.id)
    }

    private fun connectRealtime(token: String, deviceId: String) {
        realtimeStatus = "Connecting"
        realtimeClient.connect(token, deviceId)
    }

    private fun bindRealtime() {
        realtimeClient.onMessageCreated = { payload ->
            mainHandler.post {
                appendMessage(payload.message)
            }
        }
        realtimeClient.onTypingUpdated = {
            mainHandler.post {
                realtimeStatus = "Typing updated"
            }
        }
        realtimeClient.onError = { message ->
            mainHandler.post {
                realtimeStatus = "Realtime warning"
                errorMessage = message
            }
        }
    }

    private fun appendMessage(message: TaredMessage) {
        val existing = messagesByConversation[message.conversationId].orEmpty()
        if (existing.none { it.id == message.id }) {
            messagesByConversation[message.conversationId] = existing + message
        }
    }

    private fun upsertConversation(conversation: TaredConversation) {
        conversations = listOf(conversation) + conversations.filterNot { it.id == conversation.id }
    }

    private fun upsertReaction(reaction: com.tared.alpha.data.TaredReaction, messageId: String) {
        messagesByConversation.keys.toList().forEach { conversationId ->
            val messages = messagesByConversation[conversationId].orEmpty()
            messagesByConversation[conversationId] = messages.map { message ->
                if (message.id != messageId) {
                    message
                } else {
                    message.copy(
                        reactions = message.reactions
                            .filterNot { it.id == reaction.id || (it.userId == reaction.userId && it.emoji == reaction.emoji) } + reaction,
                    )
                }
            }
        }
    }

    private fun removeReactionLocally(messageId: String, reactionId: String) {
        messagesByConversation.keys.toList().forEach { conversationId ->
            val messages = messagesByConversation[conversationId].orEmpty()
            messagesByConversation[conversationId] = messages.map { message ->
                if (message.id == messageId) {
                    message.copy(reactions = message.reactions.filterNot { it.id == reactionId })
                } else {
                    message
                }
            }
        }
    }

    private suspend fun prefetchAttachmentMedia(messages: List<TaredMessage>) {
        messages.mapNotNull { it.attachmentId }.forEach { mediaId ->
            loadMedia(mediaId)
        }
    }

    private suspend fun prefetchStoryMedia(stories: List<TaredStory>) {
        stories.map { it.mediaId }.forEach { mediaId ->
            loadMedia(mediaId)
        }
    }

    private suspend fun perform(block: suspend () -> Unit) {
        isLoading = true
        errorMessage = null
        try {
            block()
        } catch (error: Throwable) {
            errorMessage = error.localizedMessage ?: "Something went wrong"
        } finally {
            isLoading = false
        }
    }
}

private object TaredAlphaMediaSamples {
    val voicePlaceholderData: ByteArray = "TARED_ALPHA_VOICE_PLACEHOLDER".toByteArray(Charsets.UTF_8)
    val gifData: ByteArray = Base64.decode("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", Base64.NO_WRAP)
    val storyImageData: ByteArray = Base64.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=", Base64.NO_WRAP)
}
