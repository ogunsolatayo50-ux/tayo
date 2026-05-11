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
import androidx.compose.ui.unit.dp
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredPrimaryButton
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredTextField
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun SignupScreen(
    appModel: TaredAppModel,
    onShowLogin: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var displayName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    TaredScreen {
        Spacer(Modifier.height(36.dp))
        TaredSectionHeader(
            title = "Create Tared",
            detail = "Device and key registration will attach here in Day 2.",
        )
        TaredGlassCard {
            Text("Create Tared account", color = TaredColors.TextSecondary)
            TaredTextField(value = displayName, onValueChange = { displayName = it }, label = "Display name")
            TaredTextField(value = email, onValueChange = { email = it }, label = "Email")
            TaredTextField(value = password, onValueChange = { password = it }, label = "Password")
            appModel.errorMessage?.let { message ->
                Text(message, color = TaredColors.AccentOrange)
            }
            TaredPrimaryButton(
                label = if (appModel.isLoading) "Creating..." else "Create account",
                onClick = {
                    scope.launch {
                        appModel.signup(email, password, displayName)
                    }
                },
            )
            TextButton(onClick = onShowLogin) {
                Text("Back to login", color = TaredColors.AccentCyan)
            }
        }
    }
}
