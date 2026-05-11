package com.tared.alpha.features.calls

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPlaceholderRow
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader

@Composable
fun CallsScreen(modifier: Modifier = Modifier) {
    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Calls",
            detail = "WebRTC audio/video signaling is non-negotiable Day 4 scope.",
        )
        TaredGlassCard {
            TaredPlaceholderRow("Maya Stone", "Ring, accept, reject, end") {
                Text("Ready", color = TaredColors.AccentCyan)
            }
            TaredPlaceholderRow("Noah Reed", "Mute, camera, local and remote media") {
                Text("Day 4", color = TaredColors.TextMuted)
            }
        }
    }
}
