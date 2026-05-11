package com.tared.alpha.features.auth

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPrimaryButton
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader

@Composable
fun SignupScreen(
    onSignup: () -> Unit,
    onShowLogin: () -> Unit,
) {
    TaredScreen {
        Spacer(Modifier.height(36.dp))
        TaredSectionHeader(
            title = "Create Tared",
            detail = "Device and key registration will attach here in Day 2.",
        )
        TaredGlassCard {
            Text("Signup placeholder", color = TaredColors.TextSecondary)
            Text("The alpha scaffold keeps account creation visually ready without feature logic.", color = TaredColors.TextMuted)
            TaredPrimaryButton(label = "Create alpha session", onClick = onSignup)
            TextButton(onClick = onShowLogin) {
                Text("Back to login", color = TaredColors.AccentCyan)
            }
        }
    }
}
