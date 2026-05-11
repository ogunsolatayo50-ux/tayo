package com.tared.alpha.features.chats

import androidx.compose.foundation.clickable
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPlaceholderRow
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader

@Composable
fun ChatListScreen(
    onOpenConversation: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Chats",
            detail = "Direct encrypted-message-ready conversations land here in Day 2.",
        )
        TaredGlassCard {
            TaredPlaceholderRow(
                title = "Maya Stone",
                detail = "Premium voice bubble preview",
                modifier = Modifier.clickable { onOpenConversation("alpha-maya") },
            ) {
                Text("Now", color = TaredColors.AccentCyan)
            }
            TaredPlaceholderRow(
                title = "Noah Reed",
                detail = "GIF and reaction-ready thread",
                modifier = Modifier.clickable { onOpenConversation("alpha-noah") },
            ) {
                Text("2m", color = TaredColors.TextMuted)
            }
        }
    }
}
