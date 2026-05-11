package com.tared.alpha.design

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun TaredScreen(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(TaredColors.AppBackground),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(TaredSpacing.Large),
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Medium),
            content = content,
        )
    }
}

@Composable
fun TaredGlassCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(TaredRadius.Card))
            .border(
                width = 1.dp,
                color = Color.White.copy(alpha = 0.09f),
                shape = RoundedCornerShape(TaredRadius.Card),
            ),
        color = TaredColors.SurfaceGlass,
        tonalElevation = 3.dp,
    ) {
        Column(
            modifier = Modifier.padding(TaredSpacing.Medium),
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
            content = content,
        )
    }
}

@Composable
fun TaredPrimaryButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Button(
        onClick = onClick,
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(TaredRadius.Control),
        colors = ButtonDefaults.buttonColors(
            containerColor = TaredColors.AccentBlue,
            contentColor = TaredColors.TextPrimary,
        ),
    ) {
        Text(label, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun TaredTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    singleLine: Boolean = true,
) {
    TextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        label = { Text(label) },
        singleLine = singleLine,
        shape = RoundedCornerShape(TaredRadius.Control),
        colors = TextFieldDefaults.colors(
            focusedContainerColor = TaredColors.SurfaceRaised,
            unfocusedContainerColor = TaredColors.SurfaceRaised,
            focusedTextColor = TaredColors.TextPrimary,
            unfocusedTextColor = TaredColors.TextPrimary,
            focusedLabelColor = TaredColors.AccentCyan,
            unfocusedLabelColor = TaredColors.TextMuted,
            focusedIndicatorColor = Color.Transparent,
            unfocusedIndicatorColor = Color.Transparent,
        ),
    )
}

@Composable
fun TaredSectionHeader(title: String, detail: String? = null) {
    Column(verticalArrangement = Arrangement.spacedBy(TaredSpacing.XSmall)) {
        Text(
            text = title,
            color = TaredColors.TextPrimary,
            fontSize = 28.sp,
            fontWeight = FontWeight.Bold,
        )
        if (detail != null) {
            Text(
                text = detail,
                color = TaredColors.TextSecondary,
                fontSize = 15.sp,
            )
        }
    }
}

@Composable
fun TaredPlaceholderRow(
    title: String,
    detail: String,
    modifier: Modifier = Modifier,
    trailing: (@Composable RowScope.() -> Unit)? = null,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(title, color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(detail, color = TaredColors.TextMuted, fontSize = 13.sp)
        }
        if (trailing != null) {
            trailing()
        }
    }
}
