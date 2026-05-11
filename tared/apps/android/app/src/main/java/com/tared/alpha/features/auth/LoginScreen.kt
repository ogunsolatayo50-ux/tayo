package com.tared.alpha.features.auth

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPrimaryButton
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredTextField
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(
    appModel: TaredAppModel,
    onShowSignup: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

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
            Text("Welcome back", color = TaredColors.TextSecondary)
            TaredTextField(value = email, onValueChange = { email = it }, label = "Email")
            TaredTextField(value = password, onValueChange = { password = it }, label = "Password")
            appModel.errorMessage?.let { message ->
                Text(message, color = TaredColors.AccentOrange)
            }
            TaredPrimaryButton(
                label = if (appModel.isLoading) "Signing in..." else "Sign in",
                onClick = {
                    scope.launch {
                        appModel.login(email, password)
                    }
                },
            )
            TextButton(onClick = onShowSignup) {
                Text("Create an account", color = TaredColors.AccentCyan)
            }
        }
    }
}
