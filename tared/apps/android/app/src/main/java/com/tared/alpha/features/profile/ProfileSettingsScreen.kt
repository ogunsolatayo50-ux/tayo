package com.tared.alpha.features.profile

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPlaceholderRow
import com.tared.alpha.design.TaredPrimaryButton
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun ProfileSettingsScreen(appModel: TaredAppModel, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()

    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Profile",
            detail = "Settings and frame options stay conversation-first.",
        )
        TaredGlassCard {
            TaredPlaceholderRow("Display name", appModel.currentUser?.displayName ?: "Alpha Tester")
            TaredPlaceholderRow("Email", appModel.currentUser?.email ?: "Signed out")
            TaredPlaceholderRow("Theme", "Dark Blue Futuristic") {
                Text("Default", color = TaredColors.AccentOrange)
            }
            TaredPlaceholderRow("Frame", "Neon orbit")
            TaredPrimaryButton(
                label = "Sign out",
                onClick = {
                    scope.launch {
                        appModel.logout()
                    }
                },
            )
        }
    }
}
