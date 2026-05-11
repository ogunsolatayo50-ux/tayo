package com.tared.alpha.state

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.tared.alpha.data.TaredApiClient
import com.tared.alpha.data.TaredAuthResponse
import com.tared.alpha.data.TaredConversation
import com.tared.alpha.data.TaredMessage
import com.tared.alpha.data.TaredSessionStore
import com.tared.alpha.data.TaredUser
import com.tared.alpha.realtime.TaredRealtimeClient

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

    val messagesByConversation = mutableStateMapOf<String, List<TaredMessage>>()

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
            messagesByConversation[conversationId] = apiClient.messages(conversationId)
            realtimeClient.joinConversation(conversationId)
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
