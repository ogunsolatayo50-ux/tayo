package com.babble.app.feature.chat

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import coil.compose.AsyncImage
import com.babble.app.core.model.Chat
import com.babble.app.core.ui.theme.AccentBlue

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatsScreen(
    onOpenChat: (String) -> Unit,
    vm: ChatsViewModel = hiltViewModel()
) {
    val uiState by vm.uiState.collectAsState()
    var showNewChat by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { vm.loadChats() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Chats", fontWeight = FontWeight.ExtraBold) },
                actions = {
                    IconButton(onClick = { showNewChat = true }) {
                        Icon(Icons.Default.Edit, null)
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { showNewChat = true }, containerColor = AccentBlue) {
                Icon(Icons.Default.Chat, null, tint = Color.White)
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when {
                uiState.isLoading -> CircularProgressIndicator(Modifier.align(Alignment.Center))
                uiState.chats.isEmpty() -> {
                    Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Default.ChatBubbleOutline, null, modifier = Modifier.size(64.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(0.4f))
                        Spacer(Modifier.height(16.dp))
                        Text("No chats yet", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(8.dp))
                        FilledTonalButton(onClick = { showNewChat = true }) { Text("Start a chat") }
                    }
                }
                else -> {
                    LazyColumn(modifier = Modifier.fillMaxSize()) {
                        items(uiState.chats, key = { it.id }) { chat ->
                            ChatListItem(chat = chat, onClick = { onOpenChat(chat.id) })
                            HorizontalDivider(modifier = Modifier.padding(start = 72.dp))
                        }
                    }
                }
            }
        }
    }

    if (showNewChat) {
        NewChatBottomSheet(onDismiss = { showNewChat = false }, onChatCreated = { chatId -> showNewChat = false; onOpenChat(chatId) })
    }
}

@Composable
fun ChatListItem(chat: Chat, onClick: () -> Unit) {
    val otherMember = chat.members.firstOrNull()
    Row(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Avatar
        UserAvatarComposable(name = chat.name, avatarUrl = otherMember?.user?.avatarUrl, size = 52)

        Column(modifier = Modifier.weight(1f)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(chat.name, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                Text(chat.lastMessageAt?.takeLast(5) ?: "", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(chat.lastMessage ?: "Start chatting", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                val count = chat.unreadCount ?: 0
                if (count > 0) {
                    Surface(shape = CircleShape, color = AccentBlue, modifier = Modifier.size(20.dp)) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(if (count > 99) "99+" else count.toString(), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun UserAvatarComposable(name: String, avatarUrl: String?, size: Int) {
    if (!avatarUrl.isNullOrBlank()) {
        AsyncImage(
            model = avatarUrl,
            contentDescription = name,
            modifier = Modifier.size(size.dp).clip(CircleShape)
        )
    } else {
        Surface(shape = CircleShape, color = AccentBlue, modifier = Modifier.size(size.dp)) {
            Box(contentAlignment = Alignment.Center) {
                Text(name.firstOrNull()?.uppercase() ?: "?", color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size * 0.38).sp)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NewChatBottomSheet(onDismiss: () -> Unit, onChatCreated: (String) -> Unit, vm: ChatsViewModel = hiltViewModel()) {
    var query by remember { mutableStateOf("") }
    val searchResults by vm.searchResults.collectAsState()

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).navigationBarsPadding()) {
            Text("New Chat", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            OutlinedTextField(value = query, onValueChange = { query = it; vm.searchUsers(it) }, label = { Text("Search by name or phone") }, leadingIcon = { Icon(Icons.Default.Search, null) }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), singleLine = true)
            Spacer(Modifier.height(8.dp))
            LazyColumn(modifier = Modifier.heightIn(max = 400.dp)) {
                items(searchResults) { user ->
                    ListItem(
                        headlineContent = { Text(user.fullName) },
                        supportingContent = { Text(user.phoneNumber) },
                        leadingContent = { UserAvatarComposable(user.fullName, user.avatarUrl, 40) },
                        modifier = Modifier.clickable {
                            vm.createDirectChat(user) { chatId -> onChatCreated(chatId) }
                        }
                    )
                }
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}
