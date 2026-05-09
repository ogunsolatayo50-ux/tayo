package com.babble.app.feature.profile

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.babble.app.core.network.ApiService
import com.babble.app.core.network.SocketManager
import com.babble.app.core.security.BiometricHelper
import com.babble.app.core.security.TokenManager
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class SettingsViewModel @Inject constructor(
    private val api: ApiService,
    private val tokenManager: TokenManager,
    private val socketManager: SocketManager,
    @ApplicationContext private val context: Context
) : ViewModel() {

    private val _uiState = MutableStateFlow(SettingsUiState())
    val uiState = _uiState.asStateFlow()

    fun load() {
        viewModelScope.launch {
            try {
                val user = api.getMyProfile()
                _uiState.value = _uiState.value.copy(
                    fullName = user.fullName,
                    phoneNumber = user.phoneNumber,
                    avatarUrl = user.avatarUrl,
                    languageCode = user.settings?.languageCode ?: "en",
                    currentLanguage = langLabel(user.settings?.languageCode ?: "en"),
                    biometricAvailable = BiometricHelper.isAvailable(context),
                    appVersion = getAppVersion()
                )
            } catch (_: Exception) {}
        }
    }

    fun toggleNotifications(enabled: Boolean) {
        _uiState.value = _uiState.value.copy(notificationsEnabled = enabled)
        viewModelScope.launch {
            try { api.updateSettings(com.babble.app.core.model.UpdateSettingsRequest(notificationsEnabled = enabled, languageCode = null, themeCode = null)) }
            catch (_: Exception) {}
        }
    }

    fun toggleBiometric(enabled: Boolean) {
        _uiState.value = _uiState.value.copy(biometricEnabled = enabled)
        // Store preference in EncryptedSharedPreferences
    }

    fun setLanguage(code: String) {
        _uiState.value = _uiState.value.copy(languageCode = code, currentLanguage = langLabel(code))
        viewModelScope.launch {
            try { api.updateSettings(com.babble.app.core.model.UpdateSettingsRequest(languageCode = code, themeCode = null, notificationsEnabled = null)) }
            catch (_: Exception) {}
        }
    }

    fun logout() {
        viewModelScope.launch {
            try { api.logout() } catch (_: Exception) {}
            tokenManager.clearAll()
            socketManager.disconnect()
        }
    }

    private fun langLabel(code: String) = when (code) {
        "en" -> "English"; "ar" -> "العربية"; "de" -> "Deutsch"; "es" -> "Español"
        "fr" -> "Français"; "he" -> "עברית"; "hi" -> "हिन्दी"; "id" -> "Bahasa Indonesia"
        "it" -> "Italiano"; "ja" -> "日本語"; "ko" -> "한국어"; "nl" -> "Nederlands"
        "pcm" -> "Naija"; "pl" -> "Polski"; "pt" -> "Português"; "ru" -> "Русский"
        "sw" -> "Kiswahili"; "tr" -> "Türkçe"; "uk" -> "Українська"; "vi" -> "Tiếng Việt"
        "yo" -> "Yorùbá"; "zh" -> "中文"; else -> "English"
    }

    private fun getAppVersion() = try {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        "${info.versionName} (${info.longVersionCode})"
    } catch (_: Exception) { "1.0.0" }
}

data class SettingsUiState(
    val fullName: String = "",
    val phoneNumber: String = "",
    val avatarUrl: String? = null,
    val languageCode: String = "en",
    val currentLanguage: String = "English",
    val notificationsEnabled: Boolean = true,
    val biometricEnabled: Boolean = false,
    val biometricAvailable: Boolean = false,
    val appVersion: String = ""
)
