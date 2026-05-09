package com.babble.app.feature.auth

import androidx.compose.animation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel

@Composable
fun AuthScreen(
    onLoginSuccess: () -> Unit,
    vm: AuthViewModel = hiltViewModel()
) {
    val uiState by vm.uiState.collectAsState()
    var mode by remember { mutableStateOf(AuthMode.LOGIN) }

    LaunchedEffect(uiState.successUser) {
        if (uiState.successUser != null) onLoginSuccess()
    }

    Surface(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.height(48.dp))

            // Logo
            BrandLogo()

            Spacer(Modifier.height(32.dp))

            // Mode selector
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Text(
                        text = when (mode) {
                            AuthMode.LOGIN  -> "Welcome back"
                            AuthMode.SIGNUP -> "Create account"
                            AuthMode.OTP    -> "Verify phone"
                        },
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold
                    )

                    when (mode) {
                        AuthMode.LOGIN  -> LoginForm(vm, uiState, onSwitchToOtp = { mode = AuthMode.OTP }, onSwitchToSignup = { mode = AuthMode.SIGNUP })
                        AuthMode.SIGNUP -> SignupForm(vm, uiState, onSwitchToLogin = { mode = AuthMode.LOGIN })
                        AuthMode.OTP    -> OtpForm(vm, uiState, onSwitchToLogin = { mode = AuthMode.LOGIN })
                    }

                    // Error
                    AnimatedVisibility(visible = uiState.error != null) {
                        Surface(
                            color = MaterialTheme.colorScheme.errorContainer,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = uiState.error ?: "",
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                modifier = Modifier.padding(12.dp),
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Login Form

@Composable
private fun LoginForm(
    vm: AuthViewModel,
    state: AuthUiState,
    onSwitchToOtp: () -> Unit,
    onSwitchToSignup: () -> Unit
) {
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    BabbleTextField(value = identifier, onValueChange = { identifier = it },
        label = "Phone or username", icon = Icons.Default.Person,
        keyboardType = KeyboardType.Text, imeAction = ImeAction.Next)

    BabbleTextField(
        value = password, onValueChange = { password = it },
        label = "Password (optional)", icon = Icons.Default.Lock,
        keyboardType = KeyboardType.Password,
        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
        trailingIcon = {
            IconButton(onClick = { showPassword = !showPassword }) {
                Icon(if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility, null)
            }
        },
        imeAction = ImeAction.Done,
        onImeAction = { vm.login(identifier, password) }
    )

    BabblePrimaryButton("Log In", isLoading = state.isLoading) { vm.login(identifier, password) }

    TextButton(onClick = onSwitchToOtp, modifier = Modifier.fillMaxWidth()) {
        Text("Use phone OTP instead")
    }
    TextButton(onClick = onSwitchToSignup, modifier = Modifier.fillMaxWidth()) {
        Text("Don't have an account? Sign Up")
    }
}

// MARK: - Signup Form

@Composable
private fun SignupForm(vm: AuthViewModel, state: AuthUiState, onSwitchToLogin: () -> Unit) {
    var fullName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("+") }
    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    BabbleTextField(fullName, { fullName = it }, "Full name", Icons.Default.Person, KeyboardType.Text)
    BabbleTextField(phone, { phone = it }, "Phone (+1234567890)", Icons.Default.Phone, KeyboardType.Phone)
    BabbleTextField(username, { username = it }, "Username (optional)", Icons.Default.AlternateEmail, KeyboardType.Text)
    BabbleTextField(password, { password = it }, "Password (optional)", Icons.Default.Lock, KeyboardType.Password,
        visualTransformation = PasswordVisualTransformation())

    BabblePrimaryButton("Create Account", state.isLoading) {
        vm.signup(fullName, phone, username.ifBlank { null }, password.ifBlank { null })
    }
    TextButton(onClick = onSwitchToLogin, Modifier.fillMaxWidth()) { Text("Already have an account? Log In") }
}

// MARK: - OTP Form

@Composable
private fun OtpForm(vm: AuthViewModel, state: AuthUiState, onSwitchToLogin: () -> Unit) {
    var phone by remember { mutableStateOf("+") }
    var otp by remember { mutableStateOf("") }
    var countdown by remember { mutableStateOf(60) }

    LaunchedEffect(countdown) {
        if (countdown > 0) {
            kotlinx.coroutines.delay(1000)
            countdown--
        }
    }

    if (!state.otpSent) {
        BabbleTextField(phone, { phone = it }, "Phone (+1234567890)", Icons.Default.Phone, KeyboardType.Phone)
        BabblePrimaryButton("Send Code", state.isLoading) { vm.sendOtp(phone) }
    } else {
        Text("Code sent to $phone", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        OtpInputField(otp = otp, onValueChange = { if (it.length <= 6) otp = it.filter(Char::isDigit) })
        BabblePrimaryButton("Verify", state.isLoading, enabled = otp.length == 6) { vm.verifyOtp(phone, otp) }

        if (countdown > 0) {
            Text("Resend in ${countdown}s", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        } else {
            TextButton(onClick = { vm.sendOtp(phone); countdown = 60 }) { Text("Resend code") }
        }
    }
    TextButton(onClick = onSwitchToLogin, Modifier.fillMaxWidth()) { Text("Back to login") }
}

// MARK: - OTP Input Field

@Composable
private fun OtpInputField(otp: String, onValueChange: (String) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        (0 until 6).forEach { i ->
            val char = otp.getOrNull(i)?.toString() ?: ""
            Surface(
                shape = MaterialTheme.shapes.medium,
                color = if (otp.length == i) MaterialTheme.colorScheme.primaryContainer
                        else MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier.size(48.dp, 56.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(char, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
    // Hidden text field to capture input
    OutlinedTextField(
        value = otp, onValueChange = onValueChange,
        modifier = Modifier.size(1.dp),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword)
    )
}

// MARK: - Shared Components

@Composable
fun BabbleTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    keyboardType: KeyboardType,
    imeAction: ImeAction = ImeAction.Next,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    trailingIcon: @Composable (() -> Unit)? = null,
    onImeAction: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        leadingIcon = { Icon(icon, contentDescription = null) },
        trailingIcon = trailingIcon,
        visualTransformation = visualTransformation,
        keyboardOptions = KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction),
        keyboardActions = KeyboardActions(onDone = { onImeAction?.invoke() }, onGo = { onImeAction?.invoke() }),
        singleLine = true,
        shape = MaterialTheme.shapes.medium,
        modifier = modifier.fillMaxWidth()
    )
}

@Composable
fun BabblePrimaryButton(
    text: String,
    isLoading: Boolean,
    enabled: Boolean = true,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        enabled = enabled && !isLoading,
        modifier = Modifier.fillMaxWidth().height(52.dp),
        shape = MaterialTheme.shapes.medium
    ) {
        if (isLoading) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
        else Text(text, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun BrandLogo() {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Surface(
            shape = MaterialTheme.shapes.extraLarge,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(80.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(Icons.Default.Chat, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(40.dp))
            }
        }
        Text("Babble", style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Black)
        Text("Talk freely", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

enum class AuthMode { LOGIN, SIGNUP, OTP }
