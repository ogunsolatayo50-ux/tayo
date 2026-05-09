package com.babble.app.feature.profile

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.babble.app.feature.chat.UserAvatarComposable

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    onLogout: () -> Unit,
    vm: SettingsViewModel = hiltViewModel()
) {
    val uiState by vm.uiState.collectAsState()
    var showLanguagePicker by remember { mutableStateOf(false) }
    var showLogoutDialog by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { vm.load() }

    Scaffold(topBar = { TopAppBar(title = { Text("Settings", fontWeight = FontWeight.ExtraBold) }) }) { padding ->
        LazyColumn(modifier = Modifier.fillMaxSize().padding(padding)) {

            // Profile
            item {
                ListItem(
                    headlineContent = { Text(uiState.fullName, fontWeight = FontWeight.SemiBold) },
                    supportingContent = { Text(uiState.phoneNumber) },
                    leadingContent = { UserAvatarComposable(uiState.fullName, uiState.avatarUrl, 56) },
                    trailingContent = { Icon(Icons.Default.ChevronRight, null) }
                )
                HorizontalDivider()
            }

            // Preferences section
            item { SectionHeader("Preferences") }

            item {
                SettingsItem(Icons.Default.Language, "Language", uiState.currentLanguage) { showLanguagePicker = true }
            }
            item {
                ListItem(
                    headlineContent = { Text("Notifications") },
                    leadingContent = { Icon(Icons.Default.Notifications, null) },
                    trailingContent = {
                        Switch(checked = uiState.notificationsEnabled, onCheckedChange = { vm.toggleNotifications(it) })
                    }
                )
            }
            item { SettingsItem(Icons.Default.DarkMode, "Appearance") {} }

            // Security section
            item { SectionHeader("Privacy & Security") }
            item { SettingsItem(Icons.Default.Lock, "Privacy") {} }
            item { SettingsItem(Icons.Default.Security, "Security") {} }
            if (uiState.biometricAvailable) {
                item {
                    ListItem(
                        headlineContent = { Text("Biometric Lock") },
                        leadingContent = { Icon(Icons.Default.Fingerprint, null) },
                        trailingContent = {
                            Switch(checked = uiState.biometricEnabled, onCheckedChange = { vm.toggleBiometric(it) })
                        }
                    )
                }
            }

            // About
            item { SectionHeader("About") }
            item { SettingsItem(Icons.Default.Info, "Version", uiState.appVersion) {} }

            // Logout
            item {
                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = { showLogoutDialog = true },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.errorContainer, contentColor = MaterialTheme.colorScheme.onErrorContainer),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp)
                ) { Icon(Icons.Default.ExitToApp, null); Spacer(Modifier.width(8.dp)); Text("Log Out", fontWeight = FontWeight.Bold) }
                Spacer(Modifier.height(24.dp))
            }
        }
    }

    // Language picker
    if (showLanguagePicker) {
        LanguagePickerDialog(
            currentCode = uiState.languageCode,
            onSelect = { code -> vm.setLanguage(code); showLanguagePicker = false },
            onDismiss = { showLanguagePicker = false }
        )
    }

    // Logout confirmation
    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            title = { Text("Log Out") },
            text = { Text("Are you sure you want to log out?") },
            confirmButton = { TextButton(onClick = { vm.logout(); onLogout() }) { Text("Log Out", color = MaterialTheme.colorScheme.error) } },
            dismissButton = { TextButton(onClick = { showLogoutDialog = false }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun SectionHeader(title: String) {
    Text(title, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(start = 16.dp, top = 20.dp, bottom = 4.dp))
    HorizontalDivider()
}

@Composable
private fun SettingsItem(icon: ImageVector, title: String, subtitle: String? = null, onClick: () -> Unit) {
    ListItem(
        headlineContent = { Text(title) },
        supportingContent = subtitle?.let { { Text(it) } },
        leadingContent = { Icon(icon, null) },
        trailingContent = { Icon(Icons.Default.ChevronRight, null) },
        modifier = Modifier.clickable(onClick = onClick)
    )
}

// MARK: - Language Picker Dialog

@Composable
private fun LanguagePickerDialog(currentCode: String, onSelect: (String) -> Unit, onDismiss: () -> Unit) {
    val languages = listOf(
        Triple("en", "🇬🇧", "English"), Triple("ar", "🇸🇦", "العربية"), Triple("de", "🇩🇪", "Deutsch"),
        Triple("es", "🇪🇸", "Español"), Triple("fr", "🇫🇷", "Français"), Triple("he", "🇮🇱", "עברית"),
        Triple("hi", "🇮🇳", "हिन्दी"), Triple("id", "🇮🇩", "Bahasa Indonesia"), Triple("it", "🇮🇹", "Italiano"),
        Triple("ja", "🇯🇵", "日本語"), Triple("ko", "🇰🇷", "한국어"), Triple("nl", "🇳🇱", "Nederlands"),
        Triple("pcm", "🇳🇬", "Naija"), Triple("pl", "🇵🇱", "Polski"), Triple("pt", "🇵🇹", "Português"),
        Triple("ru", "🇷🇺", "Русский"), Triple("sw", "🇰🇪", "Kiswahili"), Triple("tr", "🇹🇷", "Türkçe"),
        Triple("uk", "🇺🇦", "Українська"), Triple("vi", "🇻🇳", "Tiếng Việt"), Triple("yo", "🇳🇬", "Yorùbá"), Triple("zh", "🇨🇳", "中文")
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Language") },
        text = {
            LazyColumn(modifier = Modifier.heightIn(max = 400.dp)) {
                items(languages) { (code, flag, label) ->
                    ListItem(
                        headlineContent = { Text("$flag  $label") },
                        trailingContent = { if (code == currentCode) Icon(Icons.Default.Check, null, tint = MaterialTheme.colorScheme.primary) },
                        modifier = Modifier.clickable { onSelect(code) }
                    )
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
