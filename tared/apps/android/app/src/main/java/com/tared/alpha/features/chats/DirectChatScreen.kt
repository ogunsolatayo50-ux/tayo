package com.tared.alpha.features.chats

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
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
        appModel.messagesByConversation[conversationId].orEmpty().forEach { message ->
            MessageBubble(
                message = message,
                isSent = message.senderUserId == appModel.currentUser?.id,
            )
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
) {
    Box(
        modifier = Modifier.fillMaxWidth(),
        contentAlignment = if (isSent) Alignment.CenterEnd else Alignment.CenterStart,
    ) {
        Text(
            text = message.text.orEmpty(),
            color = TaredColors.TextPrimary,
            modifier = Modifier
                .fillMaxWidth(0.78f)
                .background(
                    color = if (isSent) TaredColors.BubbleSent else TaredColors.BubbleReceived,
                    shape = RoundedCornerShape(TaredRadius.Bubble),
                )
                .padding(TaredSpacing.Medium),
        )
    }
}
