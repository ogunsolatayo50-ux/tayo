/**
 * Voice Quick Record — launched via app icon hold (iOS Shortcut / Android App Shortcut).
 * Shows a full-screen recorder that automatically opens, records, and sends.
 */
import {
  View, Text, TouchableOpacity, StyleSheet, Alert, Modal,
} from 'react-native';
import { useState, useEffect, useRef, useCallback } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { formatDuration } from '../lib/time';

const ACCENT = '#2A9FD6';

export default function VoiceQuickRecordScreen() {
  const { user } = useAuthStore();
  const [state, setState] = useState<'ready' | 'recording' | 'preview' | 'sending'>('ready');
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(Array(24).fill(0.1));
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const durationRef = useRef(0);

  useEffect(() => {
    // Auto-start on mount
    startRecording();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      recordingRef.current?.stopAndUnloadAsync().catch(() => {});
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
        (status) => {
          if (status.metering !== undefined) {
            const bar = Math.max(0, (status.metering + 160) / 160);
            setWaveform((prev) => [...prev.slice(1), bar]);
          }
        },
        80,
      );
      recordingRef.current = recording;
      setState('recording');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      timerRef.current = setInterval(() => {
        durationRef.current += 1;
        setDuration(durationRef.current);
      }, 1000);
    } catch {
      Alert.alert('Error', 'Could not access microphone', [{ text: 'OK', onPress: () => router.back() }]);
    }
  }, []);

  async function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    const rec = recordingRef.current;
    if (!rec) return;
    await rec.stopAndUnloadAsync();
    const uri = rec.getURI();
    recordingRef.current = null;
    if (uri) {
      setRecordingUri(uri);
      setState('preview');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }

  function discard() {
    setRecordingUri(null);
    router.back();
  }

  async function send() {
    if (!recordingUri) return;
    setState('sending');
    try {
      // Get recent chat to send to
      const chatsRes = await apiFetch('/chats', { auth: true });
      const chats = await chatsRes.json();
      if (!Array.isArray(chats) || chats.length === 0) {
        Alert.alert('No chats', 'Start a chat first to send a voice message.', [{ text: 'OK', onPress: () => router.back() }]);
        return;
      }
      // For quick send: navigate to chat selection
      router.replace({ pathname: '/voice-send-to', params: { uri: recordingUri, duration: String(durationRef.current) } });
    } catch {
      Alert.alert('Error', 'Could not send voice message');
      setState('preview');
    }
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={22} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.title}>Voice Message</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.body}>
        {/* Waveform visualization */}
        <View style={styles.waveContainer}>
          {waveform.map((h, i) => (
            <View
              key={i}
              style={[
                styles.wavebar,
                { height: Math.max(4, h * 80), opacity: state === 'recording' ? 1 : 0.4 },
              ]}
            />
          ))}
        </View>

        {/* Timer */}
        <Text style={styles.timer}>{formatDuration(duration)}</Text>

        {state === 'ready' && (
          <Text style={styles.hint}>Starting recording…</Text>
        )}
        {state === 'recording' && (
          <Text style={styles.hint}>Recording · tap to stop</Text>
        )}
        {state === 'preview' && (
          <Text style={styles.hint}>Recording complete · {formatDuration(durationRef.current)}</Text>
        )}

        {/* Controls */}
        {state === 'recording' && (
          <TouchableOpacity style={styles.stopBtn} onPress={stopRecording}>
            <View style={styles.stopInner} />
          </TouchableOpacity>
        )}

        {state === 'preview' && (
          <View style={styles.previewControls}>
            <TouchableOpacity style={styles.discardBtn} onPress={discard}>
              <Ionicons name="trash" size={22} color="#EF4444" />
              <Text style={styles.discardText}>Discard</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sendBtn} onPress={send}>
              <Ionicons name="send" size={22} color="#FFF" />
              <Text style={styles.sendText}>Send</Text>
            </TouchableOpacity>
          </View>
        )}

        {state === 'sending' && (
          <Text style={styles.hint}>Sending…</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  closeBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#F3F4F6' },
  title: { fontSize: 17, fontWeight: '700', color: '#1F2937' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  waveContainer: { flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 3, marginBottom: 24 },
  wavebar: { width: 4, borderRadius: 3, backgroundColor: ACCENT },
  timer: { fontSize: 42, fontWeight: '800', color: '#1F2937', marginBottom: 8, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 14, color: '#9CA3AF', marginBottom: 40 },
  stopBtn: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#FEF2F2', borderWidth: 4, borderColor: '#EF4444',
    alignItems: 'center', justifyContent: 'center',
  },
  stopInner: { width: 28, height: 28, borderRadius: 6, backgroundColor: '#EF4444' },
  previewControls: { flexDirection: 'row', gap: 16 },
  discardBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16,
    backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA',
  },
  discardText: { fontSize: 15, fontWeight: '700', color: '#EF4444' },
  sendBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16,
    backgroundColor: ACCENT,
  },
  sendText: { fontSize: 15, fontWeight: '700', color: '#FFF' },
});
