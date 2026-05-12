package com.tared.alpha.features.calls

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.tared.alpha.data.TaredConversation
import com.tared.alpha.design.TaredColors
import com.tared.alpha.design.TaredGlassCard
import com.tared.alpha.design.TaredRadius
import com.tared.alpha.design.TaredScreen
import com.tared.alpha.design.TaredSectionHeader
import com.tared.alpha.design.TaredSpacing
import com.tared.alpha.state.TaredAppModel
import com.tared.alpha.state.TaredCallPhase
import com.tared.alpha.state.TaredCallSession
import com.tared.alpha.state.TaredRemoteCallMediaState
import kotlinx.coroutines.launch
import org.webrtc.SurfaceViewRenderer

@Composable
fun CallsScreen(
    appModel: TaredAppModel,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var pendingPermissionAction by remember { mutableStateOf<(() -> Unit)?>(null) }
    var pendingPermissionMediaMode by remember { mutableStateOf("audio") }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { results ->
        val mediaMode = pendingPermissionMediaMode
        val requiredPermissions = callPermissionsFor(mediaMode)
        val allGranted = requiredPermissions.all { permission ->
            results[permission] == true ||
                ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
        }
        val action = pendingPermissionAction
        pendingPermissionAction = null
        if (allGranted && action != null) {
            action()
        } else {
            appModel.reportCallPermissionDenied(mediaMode)
        }
    }

    fun runWithCallPermissions(mediaMode: String, action: () -> Unit) {
        val missingPermissions = callPermissionsFor(mediaMode).filter { permission ->
            ContextCompat.checkSelfPermission(context, permission) != PackageManager.PERMISSION_GRANTED
        }
        if (missingPermissions.isEmpty()) {
            action()
            return
        }
        pendingPermissionMediaMode = mediaMode
        pendingPermissionAction = action
        permissionLauncher.launch(missingPermissions.toTypedArray())
    }

    LaunchedEffect(Unit) {
        appModel.refreshConversations()
    }

    TaredScreen(modifier = modifier) {
        Column(
            modifier = Modifier.verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Medium),
        ) {
            TaredSectionHeader(
                title = "1:1 Calls",
                detail = "Authenticated WebRTC signaling with Android adapter boundaries ready for the native framework.",
            )

            appModel.activeCall?.let { session ->
                ActiveCallCard(
                    session = session,
                    remoteMediaState = appModel.remoteCallMediaState,
                    isLocalVideoAvailable = appModel.isLocalVideoAvailable,
                    isRemoteVideoAvailable = appModel.isRemoteVideoAvailable,
                    onBindLocalRenderer = appModel::bindLocalVideoRenderer,
                    onUnbindLocalRenderer = appModel::unbindLocalVideoRenderer,
                    onBindRemoteRenderer = appModel::bindRemoteVideoRenderer,
                    onUnbindRemoteRenderer = appModel::unbindRemoteVideoRenderer,
                    onAccept = {
                        runWithCallPermissions(session.call.mediaMode) {
                            scope.launch {
                                appModel.acceptIncomingCall()
                            }
                        }
                    },
                    onReject = appModel::rejectIncomingCall,
                    onEnd = appModel::endActiveCall,
                    onDismiss = appModel::dismissEndedCall,
                    onToggleMute = appModel::toggleMute,
                    onToggleCamera = appModel::toggleCamera,
                )
            }

            TaredGlassCard {
                Text(
                    text = "Start a call",
                    color = TaredColors.TextPrimary,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                )

                if (appModel.conversations.isEmpty()) {
                    Text(
                        text = "Start a direct chat first, then calls can ring that tester.",
                        color = TaredColors.TextSecondary,
                        fontSize = 14.sp,
                    )
                }

                appModel.conversations.forEach { conversation ->
                    CallTargetRow(
                        conversation = conversation,
                        currentUserId = appModel.currentUser?.id,
                        onStart = { mediaMode ->
                            runWithCallPermissions(mediaMode) {
                                scope.launch {
                                    appModel.startCall(conversation, mediaMode)
                                }
                            }
                        },
                    )
                }
            }

            TaredGlassCard {
                Text(
                    text = "WebRTC foundation",
                    color = TaredColors.TextPrimary,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = "The Android alpha routes ring, accept, reject, end, offer, answer, ICE, and media-state events through authenticated realtime with native WebRTC isolated behind the call adapter.",
                    color = TaredColors.TextSecondary,
                    fontSize = 14.sp,
                )
            }
        }
    }
}

@Composable
private fun ActiveCallCard(
    session: TaredCallSession,
    remoteMediaState: TaredRemoteCallMediaState,
    isLocalVideoAvailable: Boolean,
    isRemoteVideoAvailable: Boolean,
    onBindLocalRenderer: (SurfaceViewRenderer) -> Unit,
    onUnbindLocalRenderer: (SurfaceViewRenderer) -> Unit,
    onBindRemoteRenderer: (SurfaceViewRenderer) -> Unit,
    onUnbindRemoteRenderer: (SurfaceViewRenderer) -> Unit,
    onAccept: () -> Unit,
    onReject: () -> Unit,
    onEnd: () -> Unit,
    onDismiss: () -> Unit,
    onToggleMute: () -> Unit,
    onToggleCamera: () -> Unit,
) {
    TaredGlassCard {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(TaredSpacing.Medium),
        ) {
            Text(
                text = session.remoteDisplayName,
                color = TaredColors.TextPrimary,
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Text(
                text = session.statusText,
                color = TaredColors.TextSecondary,
                fontSize = 15.sp,
                textAlign = TextAlign.Center,
            )
            Text(
                text = if (session.call.mediaMode == "video") "Video call" else "Audio call",
                color = TaredColors.AccentCyan,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
            )

            CallMediaStage(
                session = session,
                remoteMediaState = remoteMediaState,
                isLocalVideoAvailable = isLocalVideoAvailable,
                isRemoteVideoAvailable = isRemoteVideoAvailable,
                onBindLocalRenderer = onBindLocalRenderer,
                onUnbindLocalRenderer = onUnbindLocalRenderer,
                onBindRemoteRenderer = onBindRemoteRenderer,
                onUnbindRemoteRenderer = onUnbindRemoteRenderer,
            )

            when (session.phase) {
                TaredCallPhase.IncomingRinging -> Row(horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
                    CallButton("Reject", TaredColors.Error, onReject, Modifier.weight(1f))
                    CallButton("Accept", TaredColors.Success, onAccept, Modifier.weight(1f))
                }

                TaredCallPhase.OutgoingRinging,
                TaredCallPhase.Connecting,
                TaredCallPhase.Active -> Row(horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small)) {
                    CallButton(if (session.isMuted) "Unmute" else "Mute", TaredColors.SurfaceRaised, onToggleMute, Modifier.weight(1f))
                    if (session.call.mediaMode == "video") {
                        CallButton(
                            if (session.isCameraEnabled) "Cam off" else "Cam on",
                            TaredColors.SurfaceRaised,
                            onToggleCamera,
                            Modifier.weight(1f),
                        )
                    }
                    CallButton("End", TaredColors.Error, onEnd, Modifier.weight(1f))
                }

                TaredCallPhase.Ended,
                TaredCallPhase.Error -> CallButton("Dismiss", TaredColors.SurfaceRaised, onDismiss, Modifier.fillMaxWidth())

                TaredCallPhase.Idle -> Unit
            }
        }
    }
}

@Composable
private fun CallMediaStage(
    session: TaredCallSession,
    remoteMediaState: TaredRemoteCallMediaState,
    isLocalVideoAvailable: Boolean,
    isRemoteVideoAvailable: Boolean,
    onBindLocalRenderer: (SurfaceViewRenderer) -> Unit,
    onUnbindLocalRenderer: (SurfaceViewRenderer) -> Unit,
    onBindRemoteRenderer: (SurfaceViewRenderer) -> Unit,
    onUnbindRemoteRenderer: (SurfaceViewRenderer) -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(280.dp)
            .clip(RoundedCornerShape(TaredRadius.Card))
            .background(TaredColors.BackgroundPrimary.copy(alpha = 0.74f)),
    ) {
        if (session.call.mediaMode == "video" && isRemoteVideoAvailable) {
            WebRtcVideoSurface(
                onBind = onBindRemoteRenderer,
                onUnbind = onUnbindRemoteRenderer,
                modifier = Modifier.matchParentSize(),
            )
        } else {
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
            ) {
                Text(
                    text = if (session.call.mediaMode == "video") "Remote video" else "Remote audio",
                    color = TaredColors.TextPrimary,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = if (remoteMediaState.audioMuted) "Remote muted" else "Remote media waiting",
                    color = TaredColors.TextSecondary,
                    fontSize = 14.sp,
                )
            }
        }

        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(TaredSpacing.Medium)
                .size(width = 112.dp, height = 148.dp)
                .clip(RoundedCornerShape(TaredRadius.Control))
                .background(TaredColors.SurfaceRaised),
        ) {
            if (session.call.mediaMode == "video" && session.isCameraEnabled && isLocalVideoAvailable) {
                WebRtcVideoSurface(
                    onBind = onBindLocalRenderer,
                    onUnbind = onUnbindLocalRenderer,
                    modifier = Modifier.matchParentSize(),
                )
            } else {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Text(
                        text = if (session.isCameraEnabled) "Local" else "Camera off",
                        color = TaredColors.TextPrimary,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = if (session.isMuted) "Muted" else "Mic on",
                        color = TaredColors.TextMuted,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun WebRtcVideoSurface(
    onBind: (SurfaceViewRenderer) -> Unit,
    onUnbind: (SurfaceViewRenderer) -> Unit,
    modifier: Modifier = Modifier,
) {
    var renderer by remember { mutableStateOf<SurfaceViewRenderer?>(null) }

    AndroidView(
        modifier = modifier,
        factory = { context ->
            SurfaceViewRenderer(context).also {
                renderer = it
                onBind(it)
            }
        },
        update = {
            onBind(it)
        },
    )

    DisposableEffect(renderer) {
        onDispose {
            renderer?.let(onUnbind)
        }
    }
}

@Composable
private fun CallTargetRow(
    conversation: TaredConversation,
    currentUserId: String?,
    onStart: (String) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(TaredRadius.Control))
            .background(TaredColors.SurfaceRaised.copy(alpha = 0.58f))
            .padding(TaredSpacing.Small),
        horizontalArrangement = Arrangement.spacedBy(TaredSpacing.Small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = conversation.titleFor(currentUserId),
                color = TaredColors.TextPrimary,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "Direct conversation",
                color = TaredColors.TextMuted,
                fontSize = 12.sp,
            )
        }
        CallButton("Audio", TaredColors.SurfaceRaised, { onStart("audio") })
        CallButton("Video", TaredColors.AccentBlue, { onStart("video") })
    }
}

private fun callPermissionsFor(mediaMode: String): List<String> =
    if (mediaMode == "video") {
        listOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA)
    } else {
        listOf(Manifest.permission.RECORD_AUDIO)
    }

@Composable
private fun CallButton(
    label: String,
    color: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Button(
        onClick = onClick,
        modifier = modifier,
        shape = RoundedCornerShape(TaredRadius.Control),
        colors = ButtonDefaults.buttonColors(
            containerColor = color,
            contentColor = TaredColors.TextPrimary,
        ),
    ) {
        Text(label, fontWeight = FontWeight.SemiBold)
    }
}
