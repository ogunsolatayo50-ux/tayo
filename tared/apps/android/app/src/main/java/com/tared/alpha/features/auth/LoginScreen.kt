package com.tared.alpha.features.auth

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPrimaryButton
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader

@Composable
fun LoginScreen(
    onLogin: () -> Unit,
    onShowSignup: () -> Unit,
) {
    TaredScreen {
        Spacer(Modifier.height(36.dp))
        Text(
            text = "Tared",
            color = TaredColors.TextPrimary,
            fontSize = 44.sp,
            fontWeight = FontWeight.Bold,
        )
        TaredSectionHeader(
            title = "Unladen Communication",
            detail = "Pure conversation without tracking, crappy ads, or bloat.",
        )
        TaredGlassCard {
            Text("Login placeholder", color = TaredColors.TextSecondary)
            Text("Auth wiring begins in the Day-2 task.", color = TaredColors.TextMuted)
            TaredPrimaryButton(label = "Enter alpha shell", onClick = onLogin)
            TextButton(onClick = onShowSignup) {
                Text("Create an account", color = TaredColors.AccentCyan)
            }
        }
    }
}
