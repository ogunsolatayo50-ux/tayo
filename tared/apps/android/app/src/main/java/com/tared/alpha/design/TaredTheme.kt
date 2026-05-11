package com.tared.alpha.design

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

object TaredColors {
    val BackgroundPrimary = Color(0xFF07111F)
    val BackgroundSecondary = Color(0xFF0B1E34)
    val SurfaceGlass = Color(0xE61A2F46)
    val SurfaceRaised = Color(0xFF10263D)
    val AccentBlue = Color(0xFF1F8CFF)
    val AccentCyan = Color(0xFF5ED7FF)
    val AccentOrange = Color(0xFFFF9B42)
    val TextPrimary = Color(0xFFF4F8FF)
    val TextSecondary = Color(0xFFB5C7DA)
    val TextMuted = Color(0xFF71869D)
    val BubbleSent = Color(0xFF126CE0)
    val BubbleReceived = Color(0xFF172D44)
    val Success = Color(0xFF54D39E)
    val Warning = Color(0xFFFFC15E)
    val Error = Color(0xFFFF6B6B)

    val AppBackground = Brush.verticalGradient(
        colors = listOf(BackgroundPrimary, BackgroundSecondary),
    )
}

object TaredSpacing {
    val XSmall = 6.dp
    val Small = 10.dp
    val Medium = 16.dp
    val Large = 24.dp
    val XLarge = 32.dp
}

object TaredRadius {
    val Bubble = 24.dp
    val Card = 22.dp
    val Control = 18.dp
}

private val TaredColorScheme = darkColorScheme(
    primary = TaredColors.AccentBlue,
    secondary = TaredColors.AccentOrange,
    tertiary = TaredColors.AccentCyan,
    background = TaredColors.BackgroundPrimary,
    surface = TaredColors.SurfaceRaised,
    onPrimary = TaredColors.TextPrimary,
    onSecondary = TaredColors.BackgroundPrimary,
    onBackground = TaredColors.TextPrimary,
    onSurface = TaredColors.TextPrimary,
    error = TaredColors.Error,
)

@Composable
fun TaredTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = TaredColorScheme,
        typography = Typography(),
        content = content,
    )
}
