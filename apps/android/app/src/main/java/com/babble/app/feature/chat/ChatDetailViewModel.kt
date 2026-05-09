package com.babble.app.feature.chat

import android.content.Context
import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.babble.app.core.model.Message
import com.babble.app.core.network.ApiService
import com.babble.app.core.network.SocketEvent
import com.babble.app.core.network.SocketManager
import com.babble.app.core.security.TokenManager
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import javax.inject.Inject

@HiltViewModel
class ChatDetailViewModel @Inject constructor(
    private val api: ApiService,
    private val socketManager: SocketManager,
    private val tokenManager: TokenManager,
    @ApplicationContext private val context: Context
) : ViewModel() {

    private val _uiState = MutableStateFlow(ChatDetailUiState())
    val uiState = _uiState.asStateFlow()

    private var currentChatId: String = ""
    private var typingJob: Job? = null

    fun loadMessages(chatId: String) {
        if (currentChatId == chatId) return
        currentChatId = chatId
        _uiState.value = _uiState.value.copy(
            currentUserId = tokenManager.getUserId() ?: ""
        )
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoading = true)
            try {
                val result = api.getMessages(chatId, limit = 30)
                _uiState.value = _uiState.value.copy(
                    messages = result.messages,
                    hasMore = result.hasMore,
                    nextCursor = result.nextCursor,
                    isLoading = false
                )
                api.markSeen(chatId)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(isLoading = false, error = e.message)
            }
        }
        setupSocket(chatId)
    }

    private fun setupSocket(chatId: String) {
        socketManager.joinChat(chatId)
        socketManager.on(SocketEvent.NEW_MESSAGE) { args ->
            val json = args.firstOrNull() as? JSONObject ?: return@on
            val msgChatId = json.optString("chatId")
            if (msgChatId != chatId) return@on
            // Parse and add message — simplified; in production use Gson
            viewModelScope.launch {
                val updated = api.getMessages(chatId, limit = 1)
                if (updated.messages.isNotEmpty()) {
                    val newMsg = updated.messages.last()
                    if (_uiState.value.messages.none { it.id == newMsg.id }) {
                        _uiState.value = _uiState.value.copy(messages = _uiState.value.messages + newMsg)
                    }
                    api.markSeen(chatId)
                }
            }
        }
        socketManager.on(SocketEvent.USER_TYPING) { args ->
            val json = args.firstOrNull() as? JSONObject ?: return@on
            val fromUserId = json.optString("userId")
            val isTyping = json.optBoolean("isTyping")
            if (fromUserId != tokenManager.getUserId()) {
                viewModelScope.launch {
                    _uiState.value = _uiState.value.copy(otherUserTyping = isTyping)
                }
            }
        }
    }

    fun onTextChange(chatId: String, text: String) {
        _uiState.value = _uiState.value.copy(inputText = text)
        socketManager.sendTyping(chatId, text.isNotBlank())
        typingJob?.cancel()
        typingJob = viewModelScope.launch {
            delay(2000)
            socketManager.sendTyping(chatId, false)
        }
    }

    fun sendMessage(chatId: String) {
        val text = _uiState.value.inputText.trim()
        if (text.isBlank()) return
        _uiState.value = _uiState.value.copy(inputText = "")
        viewModelScope.launch {
            try {
                val msg = api.sendMessage(com.babble.app.core.model.SendMessageRequest(chatId, text, "text"))
                _uiState.value = _uiState.value.copy(messages = _uiState.value.messages + msg)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(error = "Failed to send: ${e.message}")
            }
        }
    }

    fun sendVoiceMessage(chatId: String, file: File, duration: Int) {
        viewModelScope.launch {
            try {
                val filePart = MultipartBody.Part.createFormData(
                    "file", file.name, file.asRequestBody("audio/mp4".toMediaType())
                )
                val chatIdBody = chatId.toRequestBody("text/plain".toMediaType())
                val typeBody = "voice".toRequestBody("text/plain".toMediaType())
                val msg = api.uploadMedia(chatIdBody, typeBody, filePart)
                _uiState.value = _uiState.value.copy(messages = _uiState.value.messages + msg)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(error = "Failed to send voice: ${e.message}")
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        socketManager.leaveChat(currentChatId)
        socketManager.off(SocketEvent.NEW_MESSAGE)
        socketManager.off(SocketEvent.USER_TYPING)
    }
}

data class ChatDetailUiState(
    val messages: List<Message> = emptyList(),
    val inputText: String = "",
    val isLoading: Boolean = false,
    val hasMore: Boolean = false,
    val nextCursor: String? = null,
    val chatName: String = "",
    val currentUserId: String = "",
    val otherUserTyping: Boolean = false,
    val error: String? = null
)
