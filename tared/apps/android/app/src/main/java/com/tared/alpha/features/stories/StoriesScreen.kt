package com.tared.alpha.features.stories

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredSpacing

@Composable
fun StoriesScreen(modifier: Modifier = Modifier) {
    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Stories",
            detail = "Image story upload, viewer, and 24h filtering land in Day 3.",
        )
        TaredGlassCard {
            Row(horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
                StoryChip("You")
                StoryChip("Maya")
                StoryChip("Noah")
            }
        }
    }
}

@Composable
private fun StoryChip(label: String) {
    Text(
        text = label,
        color = TaredColors.TextPrimary,
    )
}
