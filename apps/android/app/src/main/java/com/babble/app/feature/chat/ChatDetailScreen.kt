package com.babble.app.feature.chat

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.babble.app.core.model.Message
import com.babble.app.core.ui.theme.AccentBlue
import com.babble.app.feature.voice.VoiceRecorderBar
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatDetailScreen(
    chatId: String,
    onBack: () -> Unit,
    onStartCall: (type: String) -> Unit,
    vm: ChatDetailViewModel = hiltViewModel()
) {
    val uiState by vm.uiState.collectAsState()
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    var showVoiceRecorder by remember { mutableStateOf(false) }

    val audioPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> if (granted) showVoiceRecorder = true }

    LaunchedEffect(chatId) { vm.loadMessages(chatId) }

    LaunchedEffect(uiState.messages.size) {
        if (uiState.messages.isNotEmpty()) {
            scope.launch { listState.animateScrollToItem(uiState.messages.lastIndex) }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(uiState.chatName, fontWeight = FontWeight.SemiBold)
                        if (uiState.otherUserTyping) {
                            Text("typing…", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, null) }
                },
                actions = {
                    IconButton(onClick = { onStartCall("audio") }) { Icon(Icons.Default.Call, null) }
                    IconButton(onClick = { onStartCall("video") }) { Icon(Icons.Default.VideoCall, null) }
                }
            )
        },
        bottomBar = {
            Column {
                if (showVoiceRecorder) {
                    VoiceRecorderBar(
                        onSend = { file, duration ->
                            showVoiceRecorder = false
                            vm.sendVoiceMessage(chatId, file, duration)
                        },
                        onCancel = { showVoiceRecorder = false }
                    )
                } else {
                    MessageInputBar(
                        text = uiState.inputText,
                        onTextChange = { vm.onTextChange(chatId, it) },
                        onSend = { vm.sendMessage(chatId) },
                        onMicClick = { audioPermission.launch(Manifest.permission.RECORD_AUDIO) }
                    )
                }
            }
        }
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            if (uiState.isLoading) {
                CircularProgressIndicator(Modifier.align(Alignment.Center))
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(8.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    if (uiState.hasMore) {
                        item {
                            CircularProgressIndicator(
                                Modifier.fillMaxWidth().wrapContentWidth().padding(8.dp)
                            )
                        }
                    }
                    items(uiState.messages, key = { it.id }) { message ->
                        MessageBubble(message, uiState.currentUserId)
                    }
                    if (uiState.otherUserTyping) {
                        item { TypingIndicator() }
                    }
                }
            }
        }
    }
}

// MARK: - Message Bubble

@Composable
fun MessageBubble(message: Message, currentUserId: String) {
    val isMine = message.senderId == currentUserId
    val bubbleBg = if (isMine) AccentBlue else MaterialTheme.colorScheme.surfaceVariant
    val textColor = if (isMine) Color.White else MaterialTheme.colorScheme.onSurface
    val shape = RoundedCornerShape(
        topStart = 18.dp, topEnd = 18.dp,
        bottomStart = if (isMine) 18.dp else 4.dp,
        bottomEnd = if (isMine) 4.dp else 18.dp
    )

    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
        horizontalArrangement = if (isMine) Arrangement.End else Arrangement.Start
    ) {
        if (!isMine) {
            // Avatar placeholder
            Surface(
                modifier = Modifier.size(28.dp).clip(RoundedCornerShape(14.dp)),
                color = AccentBlue
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(message.sender.firstOrNull()?.uppercase() ?: "?", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
            Spacer(Modifier.width(6.dp))
        }

        Column(horizontalAlignment = if (isMine) Alignment.End else Alignment.Start) {
            if (!isMine) {
                Text(message.sender, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = AccentBlue, modifier = Modifier.padding(bottom = 2.dp, start = 4.dp))
            }

            Surface(
                shape = shape,
                color = bubbleBg,
                modifier = Modifier.widthIn(max = 280.dp)
            ) {
                when {
                    message.isDeleted -> Text("Message deleted", color = textColor.copy(0.6f), modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), fontSize = 14.sp, fontStyle = androidx.compose.ui.text.font.FontStyle.Italic)
                    else -> Text(message.content, color = textColor, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), fontSize = 15.sp)
                }
            }

            Row(modifier = Modifier.padding(top = 2.dp, start = 4.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(message.createdAt.takeLast(5), fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (isMine) {
                    Icon(if (message.isSeen) Icons.Default.DoneAll else Icons.Default.Done, null, modifier = Modifier.size(14.dp), tint = if (message.isSeen) AccentBlue else MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

// MARK: - Typing Indicator

@Composable
fun TypingIndicator() {
    Row(modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Surface(shape = RoundedCornerShape(18.dp), color = MaterialTheme.colorScheme.surfaceVariant) {
            Row(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                repeat(3) {
                    Surface(modifier = Modifier.size(8.dp), shape = RoundedCornerShape(4.dp), color = MaterialTheme.colorScheme.onSurfaceVariant.copy(0.5f)) {}
                }
            }
        }
    }
}

// MARK: - Message Input Bar

@Composable
fun MessageInputBar(
    text: String,
    onTextChange: (String) -> Unit,
    onSend: () -> Unit,
    onMicClick: () -> Unit
) {
    Surface(shadowElevation = 4.dp) {
        Row(
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.Bottom,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Text field
            OutlinedTextField(
                value = text,
                onValueChange = onTextChange,
                placeholder = { Text("Message…") },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(22.dp),
                maxLines = 5,
                colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = Color.Transparent, focusedBorderColor = Color.Transparent)
            )

            // Send or Mic
            if (text.isNotBlank()) {
                FilledIconButton(onClick = onSend, modifier = Modifier.size(44.dp)) {
                    Icon(Icons.AutoMirrored.Filled.Send, null)
                }
            } else {
                FilledIconButton(onClick = onMicClick, modifier = Modifier.size(44.dp)) {
                    Icon(Icons.Default.Mic, null)
                }
            }
        }
    }
}
