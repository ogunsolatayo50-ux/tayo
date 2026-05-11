package com.tared.alpha.features.stories

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tared.alpha.data.TaredStory
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredRadius
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredSpacing
import com.tared.alpha.design.TaredTextField
import com.tared.alpha.state.TaredAppModel
import kotlinx.coroutines.launch

@Composable
fun StoriesScreen(appModel: TaredAppModel, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    var caption by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        appModel.refreshStories()
    }

    TaredScreen(modifier = modifier) {
        TaredSectionHeader(
            title = "Stories",
            detail = "Private image stories with 24h alpha expiry filtering.",
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
        ) {
            StoryChip(
                label = "Create",
                mediaData = null,
                onClick = {
                    scope.launch {
                        appModel.createSampleStory(caption.takeIf { it.isNotBlank() })
                        caption = ""
                    }
                },
            )
            appModel.stories.forEach { story ->
                LaunchedEffect(story.mediaId) {
                    appModel.loadMedia(story.mediaId)
                }
                StoryChip(
                    label = story.displayName ?: "Tared",
                    mediaData = appModel.mediaDataById[story.mediaId],
                    onClick = {},
                )
            }
        }

        TaredGlassCard {
            Text("Post story", color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
            TaredTextField(
                value = caption,
                onValueChange = { caption = it },
                label = "Caption",
            )
            Button(
                onClick = {
                    scope.launch {
                        appModel.createSampleStory(caption.takeIf { it.isNotBlank() })
                        caption = ""
                    }
                },
            ) {
                Text("Post alpha story")
            }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Medium),
        ) {
            if (appModel.stories.isEmpty()) {
                TaredGlassCard {
                    Text("No active stories yet.", color = TaredColors.TextSecondary)
                }
            }
            appModel.stories.forEach { story ->
                StoryCard(
                    story = story,
                    isMine = story.userId == appModel.currentUser?.id,
                    mediaData = appModel.mediaDataById[story.mediaId],
                    onDelete = {
                        scope.launch { appModel.deleteStory(story) }
                    },
                )
            }
        }
    }
}

@Composable
private fun StoryChip(label: String, mediaData: ByteArray?, onClick: () -> Unit) {
    Column(
        modifier = Modifier
            .clickable(onClick = onClick)
            .padding(vertical = TaredSpacing.Small),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
    ) {
        StoryImage(
            mediaData = mediaData,
            modifier = Modifier
                .size(68.dp)
                .clip(CircleShape),
            emptyLabel = label.take(1),
        )
        Text(label, color = TaredColors.TextPrimary, fontSize = 12.sp)
    }
}

@Composable
private fun StoryCard(story: TaredStory, isMine: Boolean, mediaData: ByteArray?, onDelete: () -> Unit) {
    TaredGlassCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text(story.displayName ?: "Tared", color = TaredColors.TextPrimary, fontWeight = FontWeight.SemiBold)
                Text("Expires ${story.expiresAt}", color = TaredColors.TextMuted, fontSize = 12.sp)
            }
            if (isMine) {
                TextButton(onClick = onDelete) {
                    Text("Delete", color = TaredColors.AccentOrange)
                }
            }
        }
        StoryImage(
            mediaData = mediaData,
            modifier = Modifier
                .fillMaxWidth()
                .height(190.dp)
                .clip(RoundedCornerShape(TaredRadius.Card)),
            emptyLabel = "Loading story image",
        )
        story.captionAlpha?.takeIf { it.isNotBlank() }?.let {
            Text(it, color = TaredColors.TextPrimary)
        }
    }
}

@Composable
private fun StoryImage(mediaData: ByteArray?, modifier: Modifier, emptyLabel: String) {
    val image = remember(mediaData) {
        mediaData?.let { BitmapFactory.decodeByteArray(it, 0, it.size)?.asImageBitmap() }
    }
    if (image != null) {
        Image(
            bitmap = image,
            contentDescription = "Story image",
            modifier = modifier.background(TaredColors.SurfaceRaised),
        )
    } else {
        Box(
            modifier = modifier.background(TaredColors.SurfaceRaised),
            contentAlignment = Alignment.Center,
        ) {
            Text(emptyLabel, color = TaredColors.TextSecondary, fontSize = 12.sp)
        }
    }
}
