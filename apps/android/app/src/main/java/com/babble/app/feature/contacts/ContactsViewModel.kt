package com.babble.app.feature.contacts

import android.content.Context
import android.provider.ContactsContract
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.babble.app.core.model.Contact
import com.babble.app.core.model.CreateChatRequest
import com.babble.app.core.model.SyncContactsRequest
import com.babble.app.core.network.ApiService
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class ContactsViewModel @Inject constructor(
    private val api: ApiService,
    @ApplicationContext private val context: Context
) : ViewModel() {

    private val _uiState = MutableStateFlow(ContactsUiState())
    val uiState = _uiState.asStateFlow()

    fun load() {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoading = true)
            try {
                _uiState.value = _uiState.value.copy(contacts = api.getContacts(), isLoading = false)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(isLoading = false, error = e.message)
            }
        }
    }

    fun syncContacts() {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isSyncing = true)
            try {
                val phoneContacts = readPhoneContacts()
                val result = api.syncContacts(SyncContactsRequest(phoneContacts.take(500)))
                _uiState.value = _uiState.value.copy(contacts = result.contacts, isSyncing = false)
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(isSyncing = false, error = e.message)
            }
        }
    }

    private fun readPhoneContacts(): List<Map<String, String>> {
        val contacts = mutableListOf<Map<String, String>>()
        val cursor = context.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            ),
            null, null,
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
        ) ?: return contacts

        cursor.use {
            val nameIdx = it.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
            val phoneIdx = it.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)
            while (it.moveToNext()) {
                val name = it.getString(nameIdx) ?: "Unknown"
                val phone = it.getString(phoneIdx) ?: continue
                contacts.add(mapOf("name" to name, "phoneNumber" to phone))
            }
        }
        return contacts
    }

    fun invite(contactId: String) {
        viewModelScope.launch {
            try {
                api.inviteContact(contactId)
                _uiState.value = _uiState.value.copy(
                    contacts = _uiState.value.contacts.map {
                        if (it.id == contactId) it.copy(inviteStatus = "pending") else it
                    }
                )
            } catch (_: Exception) {}
        }
    }

    fun startChat(userId: String, name: String, onCreated: (String) -> Unit) {
        viewModelScope.launch {
            try {
                val chat = api.createChat(CreateChatRequest(name = name, isGroup = false, members = listOf(userId)))
                onCreated(chat.id)
            } catch (_: Exception) {}
        }
    }
}

data class ContactsUiState(
    val contacts: List<Contact> = emptyList(),
    val isLoading: Boolean = false,
    val isSyncing: Boolean = false,
    val error: String? = null
)
