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
import com.tared.alpha.data.TaredCallSummary
import com.tared.alpha.data.TaredConversation
import com.tared.alpha.data.TaredFrameOption
import com.tared.alpha.data.TaredIceServer
import com.tared.alpha.data.TaredMessage
import com.tared.alpha.data.TaredRealtimeCallAcceptedPayload
import com.tared.alpha.data.TaredRealtimeCallDescriptionPayload
import com.tared.alpha.data.TaredRealtimeCallEndedPayload
import com.tared.alpha.data.TaredRealtimeCallRejectedPayload
import com.tared.alpha.data.TaredSessionDescription
import com.tared.alpha.data.TaredSessionStore
import com.tared.alpha.data.TaredStory
import com.tared.alpha.data.TaredUser
import com.tared.alpha.realtime.TaredRealtimeClient
import com.tared.alpha.webrtc.TaredNativeWebRtcAdapter
import com.tared.alpha.webrtc.TaredWebRtcAdapter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.webrtc.SurfaceViewRenderer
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
    var activeCall by mutableStateOf<TaredCallSession?>(null)
        private set
    var remoteCallMediaState by mutableStateOf(TaredRemoteCallMediaState())
        private set
    var isLocalVideoAvailable by mutableStateOf(false)
        private set
    var isRemoteVideoAvailable by mutableStateOf(false)
        private set

    val messagesByConversation = mutableStateMapOf<String, List<TaredMessage>>()
    val mediaDataById = mutableStateMapOf<String, ByteArray>()

    private val apiClient = TaredApiClient()
    private val sessionStore = TaredSessionStore(context.applicationContext)
    private val realtimeClient = TaredRealtimeClient(apiClient.realtimeUrl)
    private val webRtcAdapter: TaredWebRtcAdapter = TaredNativeWebRtcAdapter(context.applicationContext)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val modelScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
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
            webRtcAdapter.end()
            activeCall = null
            remoteCallMediaState = TaredRemoteCallMediaState()
            isLocalVideoAvailable = false
            isRemoteVideoAvailable = false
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

    suspend fun startCall(conversation: TaredConversation, mediaMode: String) {
        val currentUserId = currentUser?.id ?: return
        val target = conversation.participants.firstOrNull { it.userId != currentUserId }
        if (target == null) {
            errorMessage = "Calls require another conversation participant."
            return
        }

        perform {
            val response = apiClient.createCall(conversation.id, target.userId, mediaMode)
            webRtcAdapter.prepare(mediaMode, response.iceServers)
            activeCall = TaredCallSession(
                phase = TaredCallPhase.OutgoingRinging,
                call = response.call,
                remoteUserId = target.userId,
                remoteDisplayName = target.displayName,
                iceServers = response.iceServers,
                isMuted = false,
                isCameraEnabled = mediaMode == "video",
                statusText = "Ringing ${target.displayName}",
            )
            remoteCallMediaState = TaredRemoteCallMediaState()
            realtimeClient.ringCall(response.call.id)
        }
    }

    suspend fun acceptIncomingCall() {
        val session = activeCall ?: return
        if (session.phase != TaredCallPhase.IncomingRinging) return

        perform {
            val response = apiClient.call(session.call.id)
            webRtcAdapter.prepare(response.call.mediaMode, response.iceServers)
            activeCall = session.copy(
                phase = TaredCallPhase.Connecting,
                call = response.call,
                iceServers = response.iceServers,
                statusText = "Connecting",
            )
            realtimeClient.acceptCall(session.call.id)
        }
    }

    fun rejectIncomingCall() {
        val session = activeCall ?: return
        realtimeClient.rejectCall(session.call.id, "declined")
        webRtcAdapter.end()
        activeCall = session.copy(phase = TaredCallPhase.Ended, statusText = "Rejected")
    }

    fun endActiveCall() {
        val session = activeCall ?: return
        realtimeClient.endCall(session.call.id, "ended")
        webRtcAdapter.end()
        activeCall = session.copy(phase = TaredCallPhase.Ended, statusText = "Ended")
    }

    fun dismissEndedCall() {
        val phase = activeCall?.phase ?: return
        if (phase == TaredCallPhase.Ended || phase == TaredCallPhase.Error) {
            activeCall = null
            remoteCallMediaState = TaredRemoteCallMediaState()
        }
    }

    fun toggleMute() {
        val session = activeCall ?: return
        val updated = session.copy(isMuted = !session.isMuted)
        activeCall = updated
        webRtcAdapter.setAudioMuted(updated.isMuted)
        emitLocalMediaState(updated)
    }

    fun toggleCamera() {
        val session = activeCall ?: return
        if (session.call.mediaMode != "video") return

        val updated = session.copy(isCameraEnabled = !session.isCameraEnabled)
        activeCall = updated
        webRtcAdapter.setCameraEnabled(updated.isCameraEnabled)
        emitLocalMediaState(updated)
    }

    fun bindLocalVideoRenderer(renderer: SurfaceViewRenderer) {
        webRtcAdapter.bindLocalRenderer(renderer)
    }

    fun unbindLocalVideoRenderer(renderer: SurfaceViewRenderer) {
        webRtcAdapter.unbindLocalRenderer(renderer)
    }

    fun bindRemoteVideoRenderer(renderer: SurfaceViewRenderer) {
        webRtcAdapter.bindRemoteRenderer(renderer)
    }

    fun unbindRemoteVideoRenderer(renderer: SurfaceViewRenderer) {
        webRtcAdapter.unbindRemoteRenderer(renderer)
    }

    fun reportCallPermissionDenied(mediaMode: String) {
        errorMessage = if (mediaMode == "video") {
            "Microphone and camera permissions are required for video calls."
        } else {
            "Microphone permission is required for audio calls."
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
        webRtcAdapter.onLocalIceCandidate = { candidate ->
            mainHandler.post {
                activeCall?.let { session ->
                    realtimeClient.sendIceCandidate(session.call.id, session.remoteUserId, candidate)
                }
            }
        }
        webRtcAdapter.onConnectionStateChanged = { state ->
            mainHandler.post {
                if (activeCall?.phase == TaredCallPhase.Active || activeCall?.phase == TaredCallPhase.Connecting) {
                    activeCall = activeCall?.copy(statusText = "WebRTC $state")
                }
            }
        }
        webRtcAdapter.onLocalVideoChanged = { isAvailable ->
            mainHandler.post {
                isLocalVideoAvailable = isAvailable
            }
        }
        webRtcAdapter.onRemoteVideoChanged = { isAvailable ->
            mainHandler.post {
                isRemoteVideoAvailable = isAvailable
            }
        }
        webRtcAdapter.onError = { message ->
            mainHandler.post {
                errorMessage = message
            }
        }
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
        realtimeClient.onCallRinging = { payload ->
            mainHandler.post {
                handleIncomingCall(payload.call)
            }
        }
        realtimeClient.onCallAccepted = { payload ->
            mainHandler.post {
                modelScope.launch {
                    handleCallAccepted(payload)
                }
            }
        }
        realtimeClient.onCallRejected = { payload ->
            mainHandler.post {
                handleCallRejected(payload)
            }
        }
        realtimeClient.onCallEnded = { payload ->
            mainHandler.post {
                handleCallEnded(payload)
            }
        }
        realtimeClient.onCallOffer = { payload ->
            mainHandler.post {
                modelScope.launch {
                    handleCallOffer(payload)
                }
            }
        }
        realtimeClient.onCallAnswer = { payload ->
            mainHandler.post {
                modelScope.launch {
                    handleCallAnswer(payload)
                }
            }
        }
        realtimeClient.onCallIceCandidate = { payload ->
            mainHandler.post {
                webRtcAdapter.addIceCandidate(payload.candidate)
            }
        }
        realtimeClient.onCallMediaState = { payload ->
            mainHandler.post {
                remoteCallMediaState = TaredRemoteCallMediaState(
                    userId = payload.fromUserId,
                    audioMuted = payload.audioMuted,
                    cameraEnabled = payload.cameraEnabled,
                )
            }
        }
        realtimeClient.onCallError = { message ->
            mainHandler.post {
                webRtcAdapter.end()
                activeCall = activeCall?.copy(
                    phase = TaredCallPhase.Error,
                    statusText = "Call signaling error",
                )
                errorMessage = message
            }
        }
    }

    private fun handleIncomingCall(call: TaredCallSummary) {
        val currentUserId = currentUser?.id ?: return
        if (activeCall != null || call.calleeUserId != currentUserId) return

        val conversation = conversations.firstOrNull { it.id == call.conversationId }
        val caller = conversation?.participants?.firstOrNull { it.userId == call.callerUserId }
        activeCall = TaredCallSession(
            phase = TaredCallPhase.IncomingRinging,
            call = call,
            remoteUserId = call.callerUserId,
            remoteDisplayName = caller?.displayName ?: "Tared caller",
            iceServers = emptyList(),
            isMuted = false,
            isCameraEnabled = call.mediaMode == "video",
            statusText = "Incoming ${call.mediaMode} call",
        )
    }

    private fun handleCallRejected(payload: TaredRealtimeCallRejectedPayload) {
        val session = activeCall ?: return
        if (session.call.id != payload.callId) return

        webRtcAdapter.end()
        activeCall = session.copy(
            phase = TaredCallPhase.Ended,
            statusText = payload.reason ?: "Rejected",
        )
    }

    private fun handleCallEnded(payload: TaredRealtimeCallEndedPayload) {
        val session = activeCall ?: return
        if (session.call.id != payload.callId) return

        webRtcAdapter.end()
        activeCall = session.copy(
            phase = TaredCallPhase.Ended,
            statusText = payload.reason ?: "Ended",
        )
    }

    private suspend fun handleCallAccepted(payload: TaredRealtimeCallAcceptedPayload) {
        val session = activeCall ?: return
        if (session.call.id != payload.callId) return

        activeCall = session.copy(phase = TaredCallPhase.Connecting, statusText = "Connecting")
        try {
            val offer = webRtcAdapter.createOffer()
            realtimeClient.sendCallOffer(session.call.id, session.remoteUserId, offer)
        } catch (error: Throwable) {
            activeCall = session.copy(
                phase = TaredCallPhase.Error,
                statusText = error.localizedMessage ?: "Could not create call offer",
            )
        }
    }

    private suspend fun handleCallOffer(payload: TaredRealtimeCallDescriptionPayload) {
        val session = activeCall ?: return
        if (session.call.id != payload.callId) return

        try {
            webRtcAdapter.receiveRemoteDescription(TaredSessionDescription(payload.type, payload.sdp))
            val answer = webRtcAdapter.createAnswer()
            realtimeClient.sendCallAnswer(session.call.id, session.remoteUserId, answer)
            activeCall = session.copy(phase = TaredCallPhase.Active, statusText = "Active")
        } catch (error: Throwable) {
            activeCall = session.copy(
                phase = TaredCallPhase.Error,
                statusText = error.localizedMessage ?: "Could not answer call",
            )
        }
    }

    private suspend fun handleCallAnswer(payload: TaredRealtimeCallDescriptionPayload) {
        val session = activeCall ?: return
        if (session.call.id != payload.callId) return

        try {
            webRtcAdapter.receiveRemoteDescription(TaredSessionDescription(payload.type, payload.sdp))
            activeCall = session.copy(phase = TaredCallPhase.Active, statusText = "Active")
        } catch (error: Throwable) {
            activeCall = session.copy(
                phase = TaredCallPhase.Error,
                statusText = error.localizedMessage ?: "Could not connect call",
            )
        }
    }

    private fun emitLocalMediaState(session: TaredCallSession) {
        realtimeClient.sendMediaState(
            callId = session.call.id,
            targetUserId = session.remoteUserId,
            audioMuted = session.isMuted,
            cameraEnabled = session.isCameraEnabled,
        )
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

enum class TaredCallPhase {
    Idle,
    OutgoingRinging,
    IncomingRinging,
    Connecting,
    Active,
    Ended,
    Error,
}

data class TaredCallSession(
    val phase: TaredCallPhase,
    val call: TaredCallSummary,
    val remoteUserId: String,
    val remoteDisplayName: String,
    val iceServers: List<TaredIceServer>,
    val isMuted: Boolean,
    val isCameraEnabled: Boolean,
    val statusText: String,
)

data class TaredRemoteCallMediaState(
    val userId: String? = null,
    val audioMuted: Boolean = false,
    val cameraEnabled: Boolean = true,
)
