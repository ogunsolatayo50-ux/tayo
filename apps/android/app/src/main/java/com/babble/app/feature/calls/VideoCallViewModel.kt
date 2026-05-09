package com.babble.app.feature.calls

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.babble.app.core.model.CreateCallRequest
import com.babble.app.core.network.ApiService
import com.babble.app.core.network.SocketEvent
import com.babble.app.core.network.SocketManager
import com.babble.app.core.security.TokenManager
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import org.json.JSONObject
import javax.inject.Inject

@HiltViewModel
class VideoCallViewModel @Inject constructor(
    private val api: ApiService,
    private val socketManager: SocketManager,
    private val tokenManager: TokenManager
) : ViewModel() {

    private val _uiState = MutableStateFlow(VideoCallUiState())
    val uiState = _uiState.asStateFlow()

    private var callId: String? = null
    private var durationJob: kotlinx.coroutines.Job? = null

    fun startCall(chatId: String, callType: String) {
        val isVideo = callType == "video"
        _uiState.value = _uiState.value.copy(isVideoCall = isVideo, isOutgoing = true, statusText = "Connecting…")
        setupSocketListeners()
        viewModelScope.launch {
            try {
                // Get the receiver from the chat
                val chat = api.getChats().find { it.id == chatId } ?: return@launch
                val myId = tokenManager.getUserId()
                val receiver = chat.members.firstOrNull { it.userId != myId } ?: return@launch
                _uiState.value = _uiState.value.copy(peerName = receiver.user?.fullName ?: "Unknown", peerAvatar = receiver.user?.avatarUrl)

                val session = api.createCallSession(CreateCallRequest(chatId, receiver.userId, callType))
                callId = session.callId

                _uiState.value = _uiState.value.copy(isRinging = true, statusText = "Ringing…")
                sendSignal(SocketEvent.CALL_RING, chatId, receiver.userId)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(callEnded = true)
            }
        }
    }

    fun acceptCall() {
        viewModelScope.launch {
            callId?.let { id ->
                api.acceptCall(id)
                _uiState.value = _uiState.value.copy(isRinging = false, callActive = true, statusText = "Connected")
                startDurationTimer()
            }
        }
    }

    fun rejectCall() {
        viewModelScope.launch {
            callId?.let { api.rejectCall(it) }
            _uiState.value = _uiState.value.copy(callEnded = true)
        }
    }

    fun endCall() {
        viewModelScope.launch {
            callId?.let { api.endCall(it) }
            durationJob?.cancel()
            _uiState.value = _uiState.value.copy(callEnded = true)
        }
    }

    fun toggleAudio() { _uiState.value = _uiState.value.copy(isAudioMuted = !_uiState.value.isAudioMuted) }
    fun toggleVideo() { _uiState.value = _uiState.value.copy(isVideoMuted = !_uiState.value.isVideoMuted) }
    fun toggleSpeaker() { _uiState.value = _uiState.value.copy(isSpeaker = !_uiState.value.isSpeaker) }

    private fun sendSignal(event: String, chatId: String, toUserId: String, sdp: String? = null) {
        val payload = JSONObject().apply {
            put("callId", callId)
            put("chatId", chatId)
            put("toUserId", toUserId)
            put("fromUserId", tokenManager.getUserId())
            sdp?.let { put("signal", it) }
        }
        socketManager.emitCallEvent(event, payload)
    }

    private fun setupSocketListeners() {
        socketManager.on(SocketEvent.CALL_ACCEPT) { _ ->
            viewModelScope.launch {
                _uiState.value = _uiState.value.copy(isRinging = false, callActive = true, statusText = "Connected")
                startDurationTimer()
            }
        }
        socketManager.on(SocketEvent.CALL_REJECT) { _ ->
            viewModelScope.launch { _uiState.value = _uiState.value.copy(callEnded = true) }
        }
        socketManager.on(SocketEvent.CALL_END) { _ ->
            viewModelScope.launch { durationJob?.cancel(); _uiState.value = _uiState.value.copy(callEnded = true) }
        }
    }

    private fun startDurationTimer() {
        durationJob = viewModelScope.launch {
            while (true) {
                delay(1000)
                _uiState.value = _uiState.value.copy(duration = _uiState.value.duration + 1)
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        socketManager.off(SocketEvent.CALL_ACCEPT)
        socketManager.off(SocketEvent.CALL_REJECT)
        socketManager.off(SocketEvent.CALL_END)
    }
}

data class VideoCallUiState(
    val peerName: String = "",
    val peerAvatar: String? = null,
    val isVideoCall: Boolean = true,
    val isOutgoing: Boolean = true,
    val isRinging: Boolean = false,
    val callActive: Boolean = false,
    val callEnded: Boolean = false,
    val isAudioMuted: Boolean = false,
    val isVideoMuted: Boolean = false,
    val isSpeaker: Boolean = false,
    val remoteStreamActive: Boolean = false,
    val statusText: String = "Connecting…",
    val duration: Int = 0
)
