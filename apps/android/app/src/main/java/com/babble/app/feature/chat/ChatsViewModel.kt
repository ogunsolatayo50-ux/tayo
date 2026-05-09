package com.babble.app.feature.chat

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.babble.app.core.model.BabbleUser
import com.babble.app.core.model.Chat
import com.babble.app.core.model.CreateChatRequest
import com.babble.app.core.network.ApiService
import com.babble.app.core.network.SocketEvent
import com.babble.app.core.network.SocketManager
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class ChatsViewModel @Inject constructor(
    private val api: ApiService,
    private val socketManager: SocketManager
) : ViewModel() {

    private val _uiState = MutableStateFlow(ChatsUiState())
    val uiState = _uiState.asStateFlow()

    private val _searchResults = MutableStateFlow<List<BabbleUser>>(emptyList())
    val searchResults = _searchResults.asStateFlow()

    private var searchJob: Job? = null

    init { setupSocket() }

    fun loadChats() {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoading = true)
            try {
                _uiState.value = _uiState.value.copy(chats = api.getChats(), isLoading = false)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(isLoading = false, error = e.message)
            }
        }
    }

    fun searchUsers(query: String) {
        searchJob?.cancel()
        if (query.length < 2) { _searchResults.value = emptyList(); return }
        searchJob = viewModelScope.launch {
            delay(300)
            try { _searchResults.value = api.searchUsers(query) }
            catch (_: Exception) { _searchResults.value = emptyList() }
        }
    }

    fun createDirectChat(user: BabbleUser, onCreated: (String) -> Unit) {
        viewModelScope.launch {
            try {
                val chat = api.createChat(CreateChatRequest(name = user.fullName, isGroup = false, members = listOf(user.id)))
                loadChats()
                onCreated(chat.id)
            } catch (_: Exception) {}
        }
    }

    private fun setupSocket() {
        socketManager.on(SocketEvent.NEW_MESSAGE) { _ ->
            viewModelScope.launch { loadChats() }
        }
    }
}

data class ChatsUiState(
    val chats: List<Chat> = emptyList(),
    val isLoading: Boolean = false,
    val error: String? = null
)
