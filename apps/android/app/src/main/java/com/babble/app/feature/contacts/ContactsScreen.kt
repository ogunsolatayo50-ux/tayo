package com.babble.app.feature.contacts

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.babble.app.core.model.Contact
import com.babble.app.feature.chat.UserAvatarComposable

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ContactsScreen(
    onOpenChat: (String) -> Unit,
    vm: ContactsViewModel = hiltViewModel()
) {
    val uiState by vm.uiState.collectAsState()
    val contactsPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> if (granted) vm.syncContacts() }

    LaunchedEffect(Unit) { vm.load() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Contacts", fontWeight = FontWeight.ExtraBold) },
                actions = {
                    if (uiState.isSyncing) {
                        CircularProgressIndicator(modifier = Modifier.size(24.dp).padding(end = 8.dp), strokeWidth = 2.dp)
                    } else {
                        IconButton(onClick = { contactsPermission.launch(Manifest.permission.READ_CONTACTS) }) {
                            Icon(Icons.Default.Sync, contentDescription = "Sync contacts")
                        }
                    }
                }
            )
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when {
                uiState.isLoading -> CircularProgressIndicator(Modifier.align(Alignment.Center))
                uiState.contacts.isEmpty() -> {
                    Column(Modifier.align(Alignment.Center).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Default.PeopleOutline, null, Modifier.size(64.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(0.4f))
                        Spacer(Modifier.height(16.dp))
                        Text("No contacts yet", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(8.dp))
                        FilledTonalButton(onClick = { contactsPermission.launch(Manifest.permission.READ_CONTACTS) }) {
                            Icon(Icons.Default.Sync, null)
                            Spacer(Modifier.width(8.dp))
                            Text("Sync contacts")
                        }
                    }
                }
                else -> {
                    LazyColumn {
                        val babble = uiState.contacts.filter { it.isOnBabble }
                        val other = uiState.contacts.filter { !it.isOnBabble }

                        if (babble.isNotEmpty()) {
                            item { ListHeader("On Babble (${babble.size})") }
                            items(babble, key = { it.id }) { contact ->
                                ContactRow(contact, onMessage = {
                                    contact.contactUserId?.let { vm.startChat(it, contact.name, onOpenChat) }
                                })
                                HorizontalDivider(modifier = Modifier.padding(start = 72.dp))
                            }
                        }
                        if (other.isNotEmpty()) {
                            item { ListHeader("Invite to Babble (${other.size})") }
                            items(other, key = { it.id }) { contact ->
                                ContactRow(contact, onInvite = { vm.invite(contact.id) })
                                HorizontalDivider(modifier = Modifier.padding(start = 72.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ListHeader(text: String) {
    Text(text, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
}

@Composable
private fun ContactRow(contact: Contact, onMessage: (() -> Unit)? = null, onInvite: (() -> Unit)? = null) {
    ListItem(
        headlineContent = { Text(contact.name, fontWeight = FontWeight.SemiBold) },
        supportingContent = { Text(contact.phoneNumber) },
        leadingContent = { UserAvatarComposable(contact.name, contact.contactUser?.avatarUrl, 44) },
        trailingContent = {
            when {
                onMessage != null -> IconButton(onClick = onMessage) { Icon(Icons.Default.Chat, null, tint = MaterialTheme.colorScheme.primary) }
                onInvite != null  -> FilledTonalButton(onClick = onInvite, enabled = contact.inviteStatus != "pending") {
                    Text(if (contact.inviteStatus == "pending") "Invited" else "Invite")
                }
            }
        }
    )
}
