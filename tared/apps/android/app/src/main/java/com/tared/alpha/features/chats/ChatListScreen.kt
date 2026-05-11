package com.tared.alpha.features.chats

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPlaceholderRow
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredTextField
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun ChatListScreen(
    appModel: TaredAppModel,
    onOpenConversation: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var searchQuery by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        appModel.refreshConversations()
    }

    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Chats",
            detail = "Direct encrypted-message-ready conversations.",
        )
        TaredGlassCard {
            Text("Start a direct chat", color = TaredColors.TextSecondary)
            Row(horizontalArrangement = Arrangement.spacedBy(com.tared.alpha.design.TaredSpacing.Small)) {
                TaredTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    label = "Search testers",
                    modifier = Modifier.weight(1f),
                )
                Button(
                    onClick = {
                        scope.launch {
                            appModel.searchUsers(searchQuery)
                        }
                    },
                ) {
                    Text("Find")
                }
            }
            appModel.userSearchResults.forEach { user ->
                TaredPlaceholderRow(
                    title = user.displayName,
                    detail = user.email,
                    modifier = Modifier.clickable {
                        scope.launch {
                            appModel.createDirectConversation(user)
                            appModel.refreshConversations()
                        }
                    },
                ) {
                    Text("Add", color = TaredColors.AccentCyan)
                }
            }
        }
        if (appModel.isLoading) {
            CircularProgressIndicator(color = TaredColors.AccentCyan)
        }
        appModel.errorMessage?.let { message ->
            Text(message, color = TaredColors.AccentOrange)
        }
        TaredGlassCard {
            if (appModel.conversations.isEmpty()) {
                Text("No conversations yet", color = TaredColors.TextMuted)
            }
            appModel.conversations.forEach { conversation ->
                TaredPlaceholderRow(
                    title = conversation.titleFor(appModel.currentUser?.id),
                    detail = conversation.lastMessage?.text ?: "No messages yet",
                    modifier = Modifier.clickable { onOpenConversation(conversation.id) },
                ) {
                    Text("Open", color = TaredColors.AccentCyan)
                }
            }
        }
    }
}
