package com.tared.alpha.features.profile

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPlaceholderRow
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader

@Composable
fun ProfileSettingsScreen(modifier: Modifier = Modifier) {
    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Profile",
            detail = "Settings and frame options stay conversation-first.",
        )
        TaredGlassCard {
            TaredPlaceholderRow("Display name", "Alpha Tester")
            TaredPlaceholderRow("Theme", "Dark Blue Futuristic") {
                Text("Default", color = TaredColors.AccentOrange)
            }
            TaredPlaceholderRow("Frame", "Neon orbit")
        }
    }
}
