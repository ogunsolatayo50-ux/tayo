package com.tared.alpha

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.tared.alpha.features.auth.LoginScreen
import com.tared.alpha.features.auth.SignupScreen
import com.tared.alpha.features.calls.CallsScreen
import com.tared.alpha.features.chats.ChatListScreen
import com.tared.alpha.features.chats.DirectChatScreen
import com.tared.alpha.features.profile.ProfileSettingsScreen
import com.tared.alpha.features.stories.StoriesScreen
import com.tared.alpha.navigation.TaredDestination
import com.tared.alpha.state.TaredAppModel

private enum class AuthMode {
    Login,
    Signup,
}

@Composable
fun TaredApp() {
    val context = LocalContext.current
    val appModel = remember { TaredAppModel(context.applicationContext) }
    var authMode by rememberSaveable { mutableStateOf(AuthMode.Login.name) }

    LaunchedEffect(Unit) {
        appModel.restoreSession()
    }

    if (!appModel.isAuthenticated) {
        when (AuthMode.valueOf(authMode)) {
            AuthMode.Login -> LoginScreen(
                appModel = appModel,
                onShowSignup = { authMode = AuthMode.Signup.name },
            )

            AuthMode.Signup -> SignupScreen(
                appModel = appModel,
                onShowLogin = { authMode = AuthMode.Login.name },
            )
        }
    } else {
        TaredAppShell(appModel = appModel)
    }
}

@Composable
private fun TaredAppShell(appModel: TaredAppModel) {
    var selectedRoute by rememberSaveable { mutableStateOf(TaredDestination.Chats.route) }
    var activeConversationId by rememberSaveable { mutableStateOf<String?>(null) }

    Scaffold(
        bottomBar = {
            NavigationBar {
                TaredDestination.bottomBarDestinations.forEach { destination ->
                    NavigationBarItem(
                        selected = selectedRoute == destination.route,
                        onClick = {
                            activeConversationId = null
                            selectedRoute = destination.route
                        },
                        icon = { Text(destination.symbol) },
                        label = { Text(destination.title) },
                    )
                }
            }
        },
    ) { contentPadding ->
        TaredContent(
            appModel = appModel,
            contentPadding = contentPadding,
            selectedRoute = selectedRoute,
            activeConversationId = activeConversationId,
            onOpenConversation = { conversationId ->
                activeConversationId = conversationId
            },
            onCloseConversation = {
                activeConversationId = null
            },
        )
    }
}

@Composable
private fun TaredContent(
    appModel: TaredAppModel,
    contentPadding: PaddingValues,
    selectedRoute: String,
    activeConversationId: String?,
    onOpenConversation: (String) -> Unit,
    onCloseConversation: () -> Unit,
) {
    val modifier = Modifier.padding(contentPadding)

    if (activeConversationId != null) {
        DirectChatScreen(
            appModel = appModel,
            conversationId = activeConversationId,
            onBack = onCloseConversation,
            modifier = modifier,
        )
        return
    }

    when (selectedRoute) {
        TaredDestination.Chats.route -> ChatListScreen(
            appModel = appModel,
            onOpenConversation = onOpenConversation,
            modifier = modifier,
        )

        TaredDestination.Stories.route -> StoriesScreen(appModel = appModel, modifier = modifier)
        TaredDestination.Calls.route -> CallsScreen(appModel = appModel, modifier = modifier)
        TaredDestination.Profile.route -> ProfileSettingsScreen(appModel = appModel, modifier = modifier)
        else -> ChatListScreen(
            appModel = appModel,
            onOpenConversation = onOpenConversation,
            modifier = modifier,
        )
    }
}
