package com.tared.alpha.navigation

sealed class TaredDestination(
    val route: String,
    val title: String,
    val symbol: String,
) {
    data object Chats : TaredDestination("chats", "Chats", "C")
    data object Stories : TaredDestination("stories", "Stories", "S")
    data object Calls : TaredDestination("calls", "Calls", "V")
    data object Profile : TaredDestination("profile", "Profile", "P")

    companion object {
        val bottomBarDestinations = listOf(Chats, Stories, Calls, Profile)
    }
}
