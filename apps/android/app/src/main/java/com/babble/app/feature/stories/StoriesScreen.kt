package com.babble.app.feature.stories

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import coil.compose.AsyncImage
import com.babble.app.BuildConfig
import com.babble.app.core.model.Story
import com.babble.app.core.ui.theme.AccentBlue

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoriesScreen(vm: StoriesViewModel = hiltViewModel()) {
    val uiState by vm.uiState.collectAsState()
    var selectedGroup by remember { mutableStateOf<List<Story>?>(null) }

    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        uri?.let { vm.createStory(it) }
    }

    LaunchedEffect(Unit) { vm.load() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Stories", fontWeight = FontWeight.ExtraBold) },
                actions = {
                    IconButton(onClick = { pickMedia.launch("image/*") }) {
                        Icon(Icons.Default.AddCircle, null, tint = AccentBlue)
                    }
                }
            )
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when {
                uiState.isLoading -> CircularProgressIndicator(Modifier.align(Alignment.Center))
                uiState.storyGroups.isEmpty() -> {
                    Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Default.PlayCircle, null, Modifier.size(64.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(0.4f))
                        Spacer(Modifier.height(16.dp))
                        Text("No stories yet")
                        Spacer(Modifier.height(8.dp))
                        FilledTonalButton(onClick = { pickMedia.launch("image/*") }) {
                            Icon(Icons.Default.Add, null)
                            Spacer(Modifier.width(8.dp))
                            Text("Create story")
                        }
                    }
                }
                else -> {
                    LazyVerticalGrid(columns = GridCells.Fixed(2), contentPadding = PaddingValues(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(uiState.storyGroups) { group ->
                            StoryGroupCard(group = group, onClick = { selectedGroup = group.stories })
                        }
                    }
                }
            }
        }
    }

    selectedGroup?.let { stories ->
        StoryViewer(stories = stories, onDismiss = { selectedGroup = null })
    }
}

@Composable
private fun StoryGroupCard(group: StoryGroup, onClick: () -> Unit) {
    Box(
        modifier = Modifier.aspectRatio(9f / 16f).clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick)
    ) {
        val firstStory = group.stories.first()
        AsyncImage(
            model = "${BuildConfig.API_BASE_URL}${firstStory.mediaUrl}",
            contentDescription = null,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop
        )
        // Gradient overlay
        Box(modifier = Modifier.fillMaxSize().align(Alignment.BottomCenter)) {}
        // User info
        Column(modifier = Modifier.align(Alignment.BottomStart).padding(12.dp)) {
            Surface(shape = CircleShape, color = AccentBlue, modifier = Modifier.size(32.dp)) {
                Box(contentAlignment = Alignment.Center) {
                    Text(group.userName.firstOrNull()?.uppercase() ?: "?", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(group.userName, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        // Unseen indicator
        if (!group.isViewed) {
            Surface(shape = RoundedCornerShape(16.dp), color = Color.Transparent, border = ButtonDefaults.outlinedButtonBorder, modifier = Modifier.fillMaxSize()) {}
        }
    }
}

@Composable
private fun StoryViewer(stories: List<Story>, onDismiss: () -> Unit) {
    var currentIdx by remember { mutableIntStateOf(0) }
    val story = stories[currentIdx]

    AlertDialog(
        onDismissRequest = onDismiss,
        modifier = Modifier.fillMaxSize(),
        text = {
            Box(Modifier.fillMaxSize()) {
                AsyncImage(
                    model = "${BuildConfig.API_BASE_URL}${story.mediaUrl}",
                    contentDescription = null,
                    modifier = Modifier.fillMaxWidth(),
                    contentScale = ContentScale.Fit
                )
                // Navigation
                Row(Modifier.fillMaxSize()) {
                    Box(Modifier.weight(1f).fillMaxHeight().clickable { if (currentIdx > 0) currentIdx-- else onDismiss() })
                    Box(Modifier.weight(1f).fillMaxHeight().clickable { if (currentIdx < stories.lastIndex) currentIdx++ else onDismiss() })
                }
                IconButton(onClick = onDismiss, modifier = Modifier.align(Alignment.TopEnd)) {
                    Icon(Icons.Default.Close, null, tint = Color.White)
                }
            }
        },
        confirmButton = {}
    )
}

data class StoryGroup(val userId: String, val userName: String, val avatarUrl: String?, val stories: List<Story>, val isViewed: Boolean)
