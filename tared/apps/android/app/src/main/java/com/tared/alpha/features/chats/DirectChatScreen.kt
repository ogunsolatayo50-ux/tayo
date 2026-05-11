package com.tared.alpha.features.chats

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredRadius
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredSpacing

@Composable
fun DirectChatScreen(
    conversationId: String,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    TaredScreen(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TaredSectionHeader(
                title = "Direct Chat",
                detail = conversationId,
            )
            TextButton(onClick = onBack) {
                Text("Back", color = TaredColors.AccentCyan)
            }
        }
        MessageBubble(text = "Text messages connect here in Day 2.", isSent = false)
        MessageBubble(text = "Voice, emoji reactions, and GIFs land in Day 3.", isSent = true)
        TaredGlassCard {
            Text("Composer placeholder", color = TaredColors.TextSecondary, fontWeight = FontWeight.SemiBold)
            Text("The native composer shell is ready for realtime text and media controls.", color = TaredColors.TextMuted)
        }
    }
}

@Composable
private fun MessageBubble(
    text: String,
    isSent: Boolean,
) {
    Box(
        modifier = Modifier.fillMaxWidth(),
        contentAlignment = if (isSent) Alignment.CenterEnd else Alignment.CenterStart,
    ) {
        Text(
            text = text,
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
