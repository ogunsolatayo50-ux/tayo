package com.babble.app.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.babble.app.core.model.*
import com.babble.app.core.network.ApiService
import com.babble.app.core.security.TokenManager
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class AuthViewModel @Inject constructor(
    private val api: ApiService,
    private val tokenManager: TokenManager
) : ViewModel() {

    private val _isLoggedIn = MutableStateFlow(tokenManager.isLoggedIn())
    val isLoggedIn = _isLoggedIn.asStateFlow()

    private val _uiState = MutableStateFlow(AuthUiState())
    val uiState = _uiState.asStateFlow()

    // MARK: - Login

    fun login(identifier: String, password: String?) {
        if (identifier.isBlank()) { setError("Enter your phone number or username"); return }
        launchAuth {
            val response = api.login(LoginRequest(identifier.trim(), password?.ifBlank { null }))
            handleSuccess(response)
        }
    }

    // MARK: - Signup

    fun signup(fullName: String, phoneNumber: String, username: String?, password: String?) {
        if (fullName.isBlank()) { setError("Enter your full name"); return }
        if (!validatePhone(phoneNumber)) return
        launchAuth {
            val response = api.signup(
                SignupRequest(
                    fullName = fullName.trim(),
                    phoneNumber = phoneNumber.trim(),
                    username = username?.trim()?.ifBlank { null },
                    password = password?.ifBlank { null }
                )
            )
            handleSuccess(response)
        }
    }

    // MARK: - OTP

    fun sendOtp(phoneNumber: String) {
        if (!validatePhone(phoneNumber)) return
        launchAuth {
            api.sendOtp(OtpSendRequest(phoneNumber.trim()))
            _uiState.value = _uiState.value.copy(otpSent = true, isLoading = false)
        }
    }

    fun verifyOtp(phoneNumber: String, otp: String) {
        if (otp.length != 6) { setError("Enter the 6-digit code"); return }
        launchAuth {
            val response = api.verifyOtp(OtpVerifyRequest(phoneNumber.trim(), otp))
            handleSuccess(response)
        }
    }

    // MARK: - Helpers

    private fun launchAuth(block: suspend () -> Unit) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoading = true, error = null)
            try {
                block()
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(isLoading = false, error = e.message ?: "Something went wrong")
            }
        }
    }

    private fun handleSuccess(response: AuthResponse) {
        tokenManager.saveTokens(response.accessToken, response.refreshToken)
        tokenManager.saveUserId(response.user.id)
        _uiState.value = _uiState.value.copy(isLoading = false, error = null, successUser = response.user)
        _isLoggedIn.value = true
    }

    private fun validatePhone(phone: String): Boolean {
        val e164 = Regex("""^\+[1-9]\d{6,14}$""")
        if (!e164.matches(phone.trim())) {
            setError("Enter a valid phone number (e.g. +2348012345678)")
            return false
        }
        return true
    }

    private fun setError(msg: String) {
        _uiState.value = _uiState.value.copy(error = msg, isLoading = false)
    }

    fun clearError() { _uiState.value = _uiState.value.copy(error = null) }
}

data class AuthUiState(
    val isLoading: Boolean = false,
    val error: String? = null,
    val otpSent: Boolean = false,
    val successUser: User? = null
)
