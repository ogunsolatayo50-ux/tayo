package com.babble.app.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.babble.app.feature.auth.AuthScreen
import com.babble.app.feature.auth.AuthViewModel
import com.babble.app.feature.calls.VideoCallScreen
import com.babble.app.feature.chat.ChatDetailScreen
import com.babble.app.feature.main.MainScreen

sealed class Screen(val route: String) {
    data object Auth        : Screen("auth")
    data object Main        : Screen("main")
    data object ChatDetail  : Screen("chat/{chatId}") {
        fun go(chatId: String) = "chat/$chatId"
    }
    data object VideoCall   : Screen("call/{chatId}/{callType}") {
        fun go(chatId: String, callType: String) = "call/$chatId/$callType"
    }
    data object VoiceRecord : Screen("voice-record")
}

@Composable
fun BabbleNavGraph(initialDeepLink: String? = null) {
    val navController = rememberNavController()
    val authVm: AuthViewModel = hiltViewModel()
    val isLoggedIn by authVm.isLoggedIn.collectAsState()

    NavHost(
        navController = navController,
        startDestination = if (isLoggedIn) Screen.Main.route else Screen.Auth.route
    ) {
        composable(Screen.Auth.route) {
            AuthScreen(
                onLoginSuccess = {
                    navController.navigate(Screen.Main.route) {
                        popUpTo(Screen.Auth.route) { inclusive = true }
                    }
                    // Handle initial deep link after login
                    initialDeepLink?.let { handleDeepLink(it, navController) }
                }
            )
        }

        composable(Screen.Main.route) {
            MainScreen(
                onOpenChat = { chatId -> navController.navigate(Screen.ChatDetail.go(chatId)) },
                onStartCall = { chatId, type -> navController.navigate(Screen.VideoCall.go(chatId, type)) },
                onLogout = {
                    navController.navigate(Screen.Auth.route) {
                        popUpTo(0) { inclusive = true }
                    }
                },
                initialDeepLink = initialDeepLink
            )
        }

        composable(
            Screen.ChatDetail.route,
            arguments = listOf(navArgument("chatId") { type = NavType.StringType })
        ) { backStack ->
            val chatId = backStack.arguments?.getString("chatId") ?: return@composable
            ChatDetailScreen(
                chatId = chatId,
                onBack = { navController.popBackStack() },
                onStartCall = { type -> navController.navigate(Screen.VideoCall.go(chatId, type)) }
            )
        }

        composable(
            Screen.VideoCall.route,
            arguments = listOf(
                navArgument("chatId") { type = NavType.StringType },
                navArgument("callType") { type = NavType.StringType }
            )
        ) { backStack ->
            val chatId   = backStack.arguments?.getString("chatId") ?: return@composable
            val callType = backStack.arguments?.getString("callType") ?: "audio"
            VideoCallScreen(
                chatId = chatId,
                callType = callType,
                onEnd = { navController.popBackStack() }
            )
        }
    }
}

private fun handleDeepLink(path: String, navController: androidx.navigation.NavController) {
    when (path) {
        "voice-record" -> { /* handled in MainScreen */ }
        "new-chat"     -> { /* handled in MainScreen */ }
        "calls"        -> { /* handled in MainScreen */ }
    }
}
