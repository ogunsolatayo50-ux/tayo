package com.babble.app.core.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Brand colours
val AccentBlue   = Color(0xFF2A9FD6)
val AccentLight  = Color(0xFFEFF9FF)
val AccentDark   = Color(0xFF1A6F9A)
val SurfaceGray  = Color(0xFFF5F7FA)
val ErrorRed     = Color(0xFFEF4444)

private val LightColorScheme = lightColorScheme(
    primary            = AccentBlue,
    onPrimary          = Color.White,
    primaryContainer   = AccentLight,
    onPrimaryContainer = AccentDark,
    secondary          = AccentBlue,
    background         = SurfaceGray,
    surface            = Color.White,
    error              = ErrorRed,
)

private val DarkColorScheme = darkColorScheme(
    primary            = AccentBlue,
    onPrimary          = Color.White,
    primaryContainer   = AccentDark,
    onPrimaryContainer = AccentLight,
    secondary          = AccentBlue,
    background         = Color(0xFF121212),
    surface            = Color(0xFF1E1E1E),
    error              = ErrorRed,
)

@Composable
fun BabbleTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    MaterialTheme(
        colorScheme = colorScheme,
        typography  = Typography(),
        content     = content
    )
}
