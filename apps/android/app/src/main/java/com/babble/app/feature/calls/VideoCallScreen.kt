package com.babble.app.feature.calls

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import org.webrtc.EglBase
import org.webrtc.SurfaceViewRenderer

@Composable
fun VideoCallScreen(
    chatId: String,
    callType: String,
    onEnd: () -> Unit,
    vm: VideoCallViewModel = hiltViewModel()
) {
    val uiState by vm.uiState.collectAsState()

    LaunchedEffect(chatId) { vm.startCall(chatId, callType) }
    LaunchedEffect(uiState.callEnded) { if (uiState.callEnded) onEnd() }

    Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFF0F1117)) {
        Box(modifier = Modifier.fillMaxSize()) {

            // Remote video placeholder (full screen)
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                if (uiState.isVideoCall && uiState.remoteStreamActive) {
                    // RTCVideoRenderer would go here with Android WebRTC view
                    Text("Remote Video", color = Color.White.copy(0.3f))
                } else {
                    CallerAvatar(name = uiState.peerName, avatarUrl = uiState.peerAvatar)
                }
            }

            // Local video PiP
            if (uiState.isVideoCall && !uiState.isVideoMuted) {
                Surface(
                    modifier = Modifier.size(120.dp, 160.dp).align(Alignment.TopEnd).padding(16.dp).statusBarsPadding(),
                    shape = RoundedCornerShape(12.dp),
                    color = Color(0xFF2A2A2A)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text("You", color = Color.White, fontSize = 12.sp)
                    }
                }
            }

            // Header
            Column(modifier = Modifier.align(Alignment.TopStart).statusBarsPadding().padding(20.dp)) {
                Text(uiState.peerName, fontWeight = FontWeight.SemiBold, color = Color.White, fontSize = 18.sp)
                Text(uiState.statusText, color = Color.White.copy(0.6f), fontSize = 13.sp)
            }

            // Duration
            if (uiState.callActive) {
                Text(
                    text = formatDuration(uiState.duration),
                    color = Color.White,
                    fontSize = 22.sp,
                    fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace,
                    modifier = Modifier.align(Alignment.Center).padding(bottom = 120.dp)
                )
            }

            // Controls
            Row(
                modifier = Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 40.dp),
                horizontalArrangement = Arrangement.spacedBy(24.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Mute audio
                CallButton(
                    icon = if (uiState.isAudioMuted) Icons.Default.MicOff else Icons.Default.Mic,
                    label = if (uiState.isAudioMuted) "Unmute" else "Mute",
                    active = uiState.isAudioMuted,
                    onClick = { vm.toggleAudio() }
                )

                // End call
                Surface(shape = CircleShape, color = Color.Red, modifier = Modifier.size(72.dp)) {
                    IconButton(onClick = { vm.endCall(); onEnd() }, modifier = Modifier.fillMaxSize()) {
                        Icon(Icons.Default.CallEnd, null, tint = Color.White, modifier = Modifier.size(32.dp))
                    }
                }

                // Toggle video (if video call)
                if (uiState.isVideoCall) {
                    CallButton(
                        icon = if (uiState.isVideoMuted) Icons.Default.VideocamOff else Icons.Default.Videocam,
                        label = if (uiState.isVideoMuted) "Start" else "Stop",
                        active = uiState.isVideoMuted,
                        onClick = { vm.toggleVideo() }
                    )
                } else {
                    CallButton(icon = Icons.Default.VolumeUp, label = "Speaker", onClick = { vm.toggleSpeaker() })
                }
            }

            // Incoming call overlay (if ringing and we're the receiver)
            if (uiState.isRinging && !uiState.isOutgoing) {
                IncomingCallOverlay(
                    callerName = uiState.peerName,
                    callType = callType,
                    onAccept = { vm.acceptCall() },
                    onReject = { vm.rejectCall(); onEnd() }
                )
            }
        }
    }
}

@Composable
private fun CallButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    active: Boolean = false,
    onClick: () -> Unit
) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Surface(
            shape = CircleShape,
            color = if (active) Color.White.copy(0.3f) else Color.White.copy(0.15f),
            modifier = Modifier.size(56.dp)
        ) {
            IconButton(onClick = onClick, modifier = Modifier.fillMaxSize()) {
                Icon(icon, null, tint = Color.White, modifier = Modifier.size(24.dp))
            }
        }
        Text(label, color = Color.White, fontSize = 11.sp)
    }
}

@Composable
private fun CallerAvatar(name: String, avatarUrl: String?) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Surface(shape = CircleShape, color = Color(0xFF2A9FD6), modifier = Modifier.size(120.dp)) {
            Box(contentAlignment = Alignment.Center) {
                Text(name.firstOrNull()?.uppercase() ?: "?", color = Color.White, fontSize = 48.sp, fontWeight = FontWeight.Bold)
            }
        }
        Text(name, color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun IncomingCallOverlay(callerName: String, callType: String, onAccept: () -> Unit, onReject: () -> Unit) {
    Box(modifier = Modifier.fillMaxSize().navigationBarsPadding(), contentAlignment = Alignment.BottomCenter) {
        Row(modifier = Modifier.padding(bottom = 60.dp), horizontalArrangement = Arrangement.spacedBy(80.dp)) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Surface(shape = CircleShape, color = Color.Red, modifier = Modifier.size(72.dp)) {
                    IconButton(onClick = onReject, modifier = Modifier.fillMaxSize()) {
                        Icon(Icons.Default.CallEnd, null, tint = Color.White, modifier = Modifier.size(32.dp))
                    }
                }
                Text("Decline", color = Color.White, fontSize = 12.sp)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Surface(shape = CircleShape, color = Color.Green, modifier = Modifier.size(72.dp)) {
                    IconButton(onClick = onAccept, modifier = Modifier.fillMaxSize()) {
                        Icon(if (callType == "video") Icons.Default.Videocam else Icons.Default.Call, null, tint = Color.White, modifier = Modifier.size(32.dp))
                    }
                }
                Text("Accept", color = Color.White, fontSize = 12.sp)
            }
        }
    }
}

private fun formatDuration(s: Int) = "%02d:%02d".format(s / 60, s % 60)
