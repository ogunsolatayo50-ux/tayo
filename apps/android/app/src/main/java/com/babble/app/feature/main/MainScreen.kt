package com.babble.app.feature.main

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import com.babble.app.feature.chat.ChatsScreen
import com.babble.app.feature.contacts.ContactsScreen
import com.babble.app.feature.profile.SettingsScreen
import com.babble.app.feature.stories.StoriesScreen

sealed class MainTab(val route: String, val label: String, val icon: ImageVector) {
    data object Chats    : MainTab("chats",    "Chats",    Icons.Default.Chat)
    data object Contacts : MainTab("contacts", "Contacts", Icons.Default.People)
    data object Stories  : MainTab("stories",  "Stories",  Icons.Default.PlayCircle)
    data object Settings : MainTab("settings", "Settings", Icons.Default.Settings)
}

@Composable
fun MainScreen(
    onOpenChat: (String) -> Unit,
    onStartCall: (chatId: String, type: String) -> Unit,
    onLogout: () -> Unit,
    initialDeepLink: String? = null
) {
    val tabs = listOf(MainTab.Chats, MainTab.Contacts, MainTab.Stories, MainTab.Settings)
    var selectedTab by remember { mutableStateOf<MainTab>(MainTab.Chats) }

    LaunchedEffect(initialDeepLink) {
        when (initialDeepLink) {
            "calls" -> { /* navigate to calls within chats */ }
            "new-chat" -> selectedTab = MainTab.Chats
        }
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                tabs.forEach { tab ->
                    NavigationBarItem(
                        selected = selectedTab == tab,
                        onClick = { selectedTab = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) }
                    )
                }
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (selectedTab) {
                MainTab.Chats    -> ChatsScreen(onOpenChat = onOpenChat)
                MainTab.Contacts -> ContactsScreen(onOpenChat = onOpenChat)
                MainTab.Stories  -> StoriesScreen()
                MainTab.Settings -> SettingsScreen(onLogout = onLogout)
            }
        }
    }
}
