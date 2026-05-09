package com.babble.app.feature.voice

import android.content.Context
import android.media.MediaRecorder
import android.os.Build
import androidx.compose.animation.core.*
import androidx.compose.foundation.gestures.*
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import com.babble.app.core.ui.theme.AccentBlue
import kotlinx.coroutines.delay
import java.io.File

// ─── Telegram/WhatsApp-style Voice Recorder ──────────────────────────────────
// Hold to record · Slide LEFT to cancel · Slide UP to lock · Release to cancel

@Composable
fun VoiceRecorderBar(
    onSend: (File, Int) -> Unit,
    onCancel: () -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    var state by remember { mutableStateOf(RecorderState.IDLE) }
    var duration by remember { mutableIntStateOf(0) }
    var waveform by remember { mutableStateOf(List(20) { 0.1f }) }
    val recorder = remember { VoiceRecorder(context) }

    LaunchedEffect(state) {
        if (state == RecorderState.RECORDING) {
            while (state == RecorderState.RECORDING) {
                delay(1000)
                duration++
                waveform = waveform.drop(1) + recorder.getAmplitude()
            }
        }
    }

    when (state) {
        RecorderState.IDLE -> {
            MicButton(
                onHold = {
                    recorder.start()
                    state = RecorderState.RECORDING
                    duration = 0
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                },
                onSlideLeft = { onCancel() },
                onSlideUp = { state = RecorderState.LOCKED; haptic.performHapticFeedback(HapticFeedbackType.LongPress) },
                onRelease = { recorder.cancel(); onCancel() }
            )
        }
        RecorderState.RECORDING -> {
            RecordingBar(
                duration = duration,
                waveform = waveform,
                onCancel = { recorder.cancel(); state = RecorderState.IDLE; onCancel() }
            )
        }
        RecorderState.LOCKED -> {
            LockedBar(
                duration = duration,
                waveform = waveform,
                onDiscard = { recorder.cancel(); state = RecorderState.IDLE; onCancel() },
                onSend = {
                    val file = recorder.stop()
                    state = RecorderState.IDLE
                    if (file != null) onSend(file, duration)
                }
            )
        }
    }
}

// MARK: - Mic Button (hold-drag-release)

@Composable
private fun MicButton(
    onHold: () -> Unit,
    onSlideLeft: () -> Unit,
    onSlideUp: () -> Unit,
    onRelease: () -> Unit
) {
    var offsetX by remember { mutableFloatStateOf(0f) }
    var offsetY by remember { mutableFloatStateOf(0f) }

    Surface(
        shape = CircleShape,
        color = AccentBlue,
        modifier = Modifier
            .size(44.dp)
            .pointerInput(Unit) {
                detectDragGesturesAfterLongPress(
                    onLongPressStart = { onHold() },
                    onDragEnd = { onRelease() },
                    onDragCancel = { onRelease() }
                ) { _, drag ->
                    offsetX += drag.x
                    offsetY += drag.y
                    when {
                        offsetX < -150 -> { onSlideLeft(); offsetX = 0f; offsetY = 0f }
                        offsetY < -150 -> { onSlideUp(); offsetX = 0f; offsetY = 0f }
                    }
                }
            }
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(Icons.Default.Mic, contentDescription = "Hold to record", tint = Color.White)
        }
    }
}

// MARK: - Recording Bar

@Composable
private fun RecordingBar(duration: Int, waveform: List<Float>, onCancel: () -> Unit) {
    Surface(shadowElevation = 4.dp, shape = RoundedCornerShape(22.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Cancel hint
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.ChevronLeft, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
                Text("Cancel", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelMedium)
            }
            Spacer(Modifier.weight(1f))
            // Recording indicator
            Surface(shape = CircleShape, color = Color.Red, modifier = Modifier.size(8.dp)) {}
            Text(formatDuration(duration), style = MaterialTheme.typography.labelMedium, fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace)
            // Mini waveform
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                waveform.forEach { h ->
                    Surface(shape = RoundedCornerShape(2.dp), color = AccentBlue, modifier = Modifier.width(3.dp).height((h * 24).dp.coerceAtLeast(3.dp))) {}
                }
            }
            Spacer(Modifier.weight(1f))
            // Lock hint
            Icon(Icons.Default.Lock, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
        }
    }
}

// MARK: - Locked Bar

@Composable
private fun LockedBar(duration: Int, waveform: List<Float>, onDiscard: () -> Unit, onSend: () -> Unit) {
    Surface(shadowElevation = 4.dp) {
        Row(
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            IconButton(onClick = onDiscard) {
                Icon(Icons.Default.Delete, null, tint = MaterialTheme.colorScheme.error)
            }
            Text(formatDuration(duration), style = MaterialTheme.typography.labelMedium, fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace)
            Row(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
                waveform.forEach { h ->
                    Surface(shape = RoundedCornerShape(2.dp), color = AccentBlue, modifier = Modifier.width(3.dp).height((h * 24).dp.coerceAtLeast(3.dp))) {}
                }
            }
            FilledIconButton(onClick = onSend, modifier = Modifier.size(44.dp)) {
                Icon(Icons.Default.Send, null)
            }
        }
    }
}

private fun formatDuration(seconds: Int) = "%02d:%02d".format(seconds / 60, seconds % 60)

// MARK: - Recorder States

enum class RecorderState { IDLE, RECORDING, LOCKED }

// MARK: - Voice Recorder

class VoiceRecorder(private val context: Context) {
    private var recorder: MediaRecorder? = null
    private var outputFile: File? = null

    fun start() {
        val file = File.createTempFile("voice_", ".m4a", context.cacheDir)
        outputFile = file
        recorder = (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            MediaRecorder(context) else @Suppress("DEPRECATION") MediaRecorder()
        ).apply {
            setAudioSource(MediaRecorder.AudioSource.MIC)
            setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            setAudioSamplingRate(48000)
            setAudioEncodingBitRate(128000)
            setOutputFile(file.absolutePath)
            prepare()
            start()
        }
    }

    fun stop(): File? {
        return try {
            recorder?.stop()
            recorder?.release()
            recorder = null
            outputFile
        } catch (e: Exception) {
            cancel()
            null
        }
    }

    fun cancel() {
        try {
            recorder?.stop()
        } catch (_: Exception) {}
        recorder?.release()
        recorder = null
        outputFile?.delete()
        outputFile = null
    }

    fun getAmplitude(): Float {
        return try {
            val max = recorder?.maxAmplitude ?: 0
            (max.toFloat() / 32767f).coerceIn(0f, 1f)
        } catch (_: Exception) { 0.1f }
    }
}
