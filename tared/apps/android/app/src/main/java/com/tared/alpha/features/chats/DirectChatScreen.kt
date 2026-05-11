package com.tared.alpha.features.chats

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tared.alpha.data.TaredMessage
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredRadius
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredSpacing
import com.tared.alpha.design.TaredTextField
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun DirectChatScreen(
    appModel: TaredAppModel,
    conversationId: String,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var draft by remember { mutableStateOf("") }
    var isRecordingVoice by remember { mutableStateOf(false) }
    var recordingStartedAt by remember { mutableStateOf(0L) }
    var reactionTargetMessageId by remember { mutableStateOf<String?>(null) }
    var playingMessageId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(conversationId) {
        appModel.loadMessages(conversationId)
    }

    DisposableEffect(conversationId) {
        onDispose { appModel.leaveConversation(conversationId) }
    }

    TaredScreen(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TaredSectionHeader(
                title = "Direct Chat",
                detail = appModel.realtimeStatus,
            )
            TextButton(onClick = onBack) {
                Text("Back", color = TaredColors.AccentCyan)
            }
        }
        if (appModel.isLoading) {
            CircularProgressIndicator(color = TaredColors.AccentCyan)
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
        ) {
            appModel.messagesByConversation[conversationId].orEmpty().forEach { message ->
                LaunchedEffect(message.attachmentId) {
                    message.attachmentId?.let { appModel.loadMedia(it) }
                }
                MessageBubble(
                    message = message,
                    isSent = message.senderUserId == appModel.currentUser?.id,
                    mediaData = message.attachmentId?.let { appModel.mediaDataById[it] },
                    isPlaying = playingMessageId == message.id,
                    onPlayToggle = {
                        playingMessageId = if (playingMessageId == message.id) null else message.id
                    },
                    onReact = {
                        reactionTargetMessageId = if (reactionTargetMessageId == message.id) null else message.id
                    },
                )
                if (reactionTargetMessageId == message.id) {
                    ReactionPicker { option ->
                        reactionTargetMessageId = null
                        scope.launch { appModel.addReaction(message.id, option.key) }
                    }
                }
            }
        }

        TaredGlassCard {
            Text("Text composer", color = TaredColors.TextSecondary, fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
                TaredTextField(
                    value = draft,
                    onValueChange = {
                        draft = it
                        if (it.isBlank()) {
                            appModel.typingStopped(conversationId)
                        } else {
                            appModel.typingStarted(conversationId)
                        }
                    },
                    label = "Message",
                    modifier = Modifier.weight(1f),
                )
                Button(
                    onClick = {
                        val text = draft
                        draft = ""
                        scope.launch {
                            appModel.sendText(text, conversationId)
                        }
                    },
                ) {
                    Text("Send")
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
                OutlinedButton(
                    modifier = Modifier.weight(1f),
                    onClick = {
                        if (isRecordingVoice) {
                            val durationMs = (System.currentTimeMillis() - recordingStartedAt).toInt().coerceAtLeast(1_000)
                            isRecordingVoice = false
                            scope.launch {
                                appModel.sendVoicePlaceholder(durationMs, conversationId)
                            }
                        } else {
                            recordingStartedAt = System.currentTimeMillis()
                            isRecordingVoice = true
                        }
                    },
                ) {
                    Text(if (isRecordingVoice) "Send voice" else "Voice")
                }
                OutlinedButton(
                    modifier = Modifier.weight(1f),
                    onClick = {
                        scope.launch {
                            appModel.sendSampleGif(conversationId)
                        }
                    },
                ) {
                    Text("GIF")
                }
            }
            if (isRecordingVoice) {
                Text("Recording alpha voice clip", color = TaredColors.AccentOrange, fontSize = 13.sp)
            }
            appModel.errorMessage?.let { message ->
                Text(message, color = TaredColors.AccentOrange)
            }
        }
    }
}

@Composable
private fun MessageBubble(
    message: TaredMessage,
    isSent: Boolean,
    mediaData: ByteArray?,
    isPlaying: Boolean,
    onPlayToggle: () -> Unit,
    onReact: () -> Unit,
) {
    Box(
        modifier = Modifier.fillMaxWidth(),
        contentAlignment = if (isSent) Alignment.CenterEnd else Alignment.CenterStart,
    ) {
        Column(horizontalAlignment = if (isSent) Alignment.End else Alignment.Start) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(0.78f)
                    .background(
                        color = if (isSent) TaredColors.BubbleSent else TaredColors.BubbleReceived,
                        shape = RoundedCornerShape(TaredRadius.Bubble),
                    )
                    .padding(TaredSpacing.Medium),
                verticalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
            ) {
                when (message.kind) {
                    "voice" -> VoiceBubble(isPlaying = isPlaying, onPlayToggle = onPlayToggle)
                    "gif" -> GifBubble(mediaData = mediaData)
                    else -> Text(text = message.text.orEmpty(), color = TaredColors.TextPrimary)
                }
                if (message.reactions.isNotEmpty()) {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        message.reactions.forEach { reaction ->
                            Text(
                                text = ReactionOption.fromKey(reaction.emoji)?.symbol ?: reaction.emoji,
                                color = TaredColors.TextPrimary,
                                modifier = Modifier
                                    .background(TaredColors.BackgroundPrimary.copy(alpha = 0.86f), CircleShape)
                                    .padding(horizontal = 8.dp, vertical = 3.dp),
                            )
                        }
                    }
                }
            }
            Text(
                text = "React",
                color = TaredColors.AccentCyan,
                fontSize = 12.sp,
                modifier = Modifier
                    .padding(top = 4.dp)
                    .clickable(onClick = onReact),
            )
        }
    }
}

@Composable
private fun VoiceBubble(isPlaying: Boolean, onPlayToggle: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
        Text(
            text = if (isPlaying) "Pause" else "Play",
            color = TaredColors.TextPrimary,
            modifier = Modifier
                .background(TaredColors.AccentCyan.copy(alpha = 0.2f), CircleShape)
                .clickable(onClick = onPlayToggle)
                .padding(horizontal = 12.dp, vertical = 8.dp),
        )
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Voice message", color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
            LinearProgressIndicator(
                progress = if (isPlaying) 0.46f else 0f,
                modifier = Modifier.width(140.dp),
                color = TaredColors.AccentCyan,
                trackColor = TaredColors.SurfaceRaised,
            )
            Text(if (isPlaying) "Playing preview" else "Tap to play", color = TaredColors.TextSecondary, fontSize = 12.sp)
        }
    }
}

@Composable
private fun GifBubble(mediaData: ByteArray?) {
    val image = remember(mediaData) {
        mediaData?.let { BitmapFactory.decodeByteArray(it, 0, it.size)?.asImageBitmap() }
    }
    Column(verticalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
        if (image != null) {
            Image(
                bitmap = image,
                contentDescription = "Safe GIF preview",
                modifier = Modifier
                    .fillMaxWidth()
                    .height(120.dp)
                    .clip(RoundedCornerShape(TaredRadius.Control))
                    .background(TaredColors.SurfaceRaised),
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(120.dp)
                    .clip(RoundedCornerShape(TaredRadius.Control))
                    .background(TaredColors.SurfaceRaised),
                contentAlignment = Alignment.Center,
            ) {
                Text("Loading GIF", color = TaredColors.TextSecondary)
            }
        }
        Text("Safe GIF", color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun ReactionPicker(onSelect: (ReactionOption) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = TaredSpacing.Small, end = TaredSpacing.Small),
        horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small, Alignment.CenterHorizontally),
    ) {
        ReactionOption.entries.forEach { option ->
            Text(
                text = option.symbol,
                color = TaredColors.TextPrimary,
                modifier = Modifier
                    .background(TaredColors.SurfaceRaised, CircleShape)
                    .clickable { onSelect(option) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }
    }
}

private enum class ReactionOption(val key: String, val symbol: String) {
    Heart("heart", "❤️"),
    Laugh("laugh", "😂"),
    Wow("wow", "😮"),
    Sad("sad", "😢"),
    Fire("fire", "🔥"),
    ThumbsUp("thumbs_up", "👍");

    companion object {
        fun fromKey(key: String): ReactionOption? = entries.firstOrNull { it.key == key }
    }
}
