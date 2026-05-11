package com.tared.alpha.features.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tared.alpha.data.TaredFrameOption
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPrimaryButton
import com.tared.alpha.design.TaredRadius
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredSpacing
import com.tared.alpha.design.TaredTextField
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun ProfileSettingsScreen(appModel: TaredAppModel, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    var displayName by remember { mutableStateOf(appModel.currentUser?.displayName.orEmpty()) }
    var themePreference by remember { mutableStateOf(appModel.currentUser?.themePreference ?: "dark_blue_futuristic") }

    LaunchedEffect(appModel.currentUser?.id) {
        displayName = appModel.currentUser?.displayName.orEmpty()
        themePreference = appModel.currentUser?.themePreference ?: "dark_blue_futuristic"
        appModel.loadFrames()
    }

    TaredScreen(modifier = modifier) {
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Medium),
        ) {
            TaredSectionHeader(
                title = "Profile",
                detail = "Premium identity, settings, and frame options.",
            )
            TaredGlassCard {
                Box(
                    modifier = Modifier
                        .size(104.dp)
                        .clip(CircleShape)
                        .background(TaredColors.AccentCyan.copy(alpha = 0.16f))
                        .align(Alignment.CenterHorizontally),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = appModel.currentUser?.displayName?.take(1)?.uppercase() ?: "T",
                        color = TaredColors.AccentCyan,
                        fontSize = 36.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
                Text(
                    text = appModel.currentUser?.displayName ?: "Tared Profile",
                    color = TaredColors.TextPrimary,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.align(Alignment.CenterHorizontally),
                )
                Text(
                    text = appModel.currentUser?.email ?: "Signed out",
                    color = TaredColors.TextSecondary,
                    modifier = Modifier.align(Alignment.CenterHorizontally),
                )
            }

            TaredGlassCard {
                Text("Profile", color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
                TaredTextField(
                    value = displayName,
                    onValueChange = { displayName = it },
                    label = "Display name",
                )
                Row(horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
                    ThemeOption("dark_blue_futuristic", "Blue", themePreference) { themePreference = it }
                    ThemeOption("soft_light_luxury", "Light", themePreference) { themePreference = it }
                    ThemeOption("dark_bronze_premium", "Bronze", themePreference) { themePreference = it }
                }
                TaredPrimaryButton(
                    label = "Save profile",
                    onClick = {
                        scope.launch {
                            appModel.updateProfile(displayName, themePreference)
                        }
                    },
                )
            }

            FrameSelector(
                frames = appModel.frames,
                selectedFrameId = appModel.currentUser?.frameOptionId,
                onRefresh = { scope.launch { appModel.loadFrames() } },
                onSelect = { frame -> scope.launch { appModel.setFrame(frame) } },
            )

            TaredGlassCard {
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
}

@Composable
private fun ThemeOption(id: String, label: String, selectedTheme: String, onSelect: (String) -> Unit) {
    FilterChip(
        selected = selectedTheme == id,
        onClick = { onSelect(id) },
        label = { Text(label) },
    )
}

@Composable
private fun FrameSelector(
    frames: List<TaredFrameOption>,
    selectedFrameId: String?,
    onRefresh: () -> Unit,
    onSelect: (TaredFrameOption) -> Unit,
) {
    TaredGlassCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Frames", color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
            TextButton(onClick = onRefresh) {
                Text("Refresh", color = TaredColors.AccentCyan)
            }
        }
        if (frames.isEmpty()) {
            Text("No frame options loaded yet.", color = TaredColors.TextSecondary)
        }
        frames.forEach { frame ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(TaredRadius.Control))
                    .background(TaredColors.SurfaceRaised.copy(alpha = 0.64f))
                    .clickable { onSelect(frame) }
                    .padding(TaredSpacing.Medium),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(frame.displayName, color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
                    Text(frame.themeFamily.replace("_", " "), color = TaredColors.TextMuted, fontSize = 12.sp)
                }
                if (selectedFrameId == frame.id) {
                    Text("Selected", color = TaredColors.Success, fontSize = 12.sp)
                } else {
                    Text("Use", color = TaredColors.AccentCyan, fontSize = 12.sp)
                }
            }
        }
    }
}
