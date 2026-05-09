/**
 * Telegram/WhatsApp-style voice recorder for React Native.
 * Hold to record, slide left to cancel, slide up to lock.
 */
import {
  View, TouchableOpacity, Text, StyleSheet, PanResponder,
  Animated, Alert,
} from 'react-native';
import { useRef, useState, useCallback } from 'react';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration } from '../lib/time';

const ACCENT = '#2A9FD6';
const CANCEL_THRESHOLD = -80;
const LOCK_THRESHOLD = -80;

interface Props {
  onSend: (uri: string, duration: number) => void;
  disabled?: boolean;
}

type State = 'idle' | 'recording' | 'locked';

export default function VoiceRecorder({ onSend, disabled }: Props) {
  const [recState, setRecState] = useState<State>('idle');
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(Array(20).fill(0.1));

  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const waveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recDuration = useRef(0);

  const dragX = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const startXY = useRef({ x: 0, y: 0 });

  const startRecording = useCallback(async () => {
    if (disabled) return;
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
        100,
      );
      recordingRef.current = recording;
      recDuration.current = 0;
      setDuration(0);
      setRecState('recording');
      timerRef.current = setInterval(() => {
        recDuration.current += 1;
        setDuration(recDuration.current);
      }, 1000);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      Alert.alert('Error', 'Microphone permission denied');
    }
  }, [disabled]);

  const stopRecording = useCallback(async (send: boolean) => {
    if (timerRef.current) clearInterval(timerRef.current);
    const recording = recordingRef.current;
    if (!recording) return;
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      recordingRef.current = null;
      if (send && uri) {
        onSend(uri, recDuration.current);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch { /* ignore */ }
    setRecState('idle');
    setDuration(0);
    setWaveform(Array(20).fill(0.1));
    dragX.setValue(0);
    dragY.setValue(0);
  }, [onSend, dragX, dragY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        startXY.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        startRecording();
      },
      onPanResponderMove: (_, gs) => {
        dragX.setValue(Math.min(0, gs.dx));
        dragY.setValue(Math.min(0, gs.dy));

        if (gs.dx < CANCEL_THRESHOLD) {
          stopRecording(false);
        } else if (gs.dy < LOCK_THRESHOLD) {
          setRecState('locked');
          dragX.setValue(0);
          dragY.setValue(0);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
      },
      onPanResponderRelease: () => {
        const state = recState;
        if (state === 'recording') stopRecording(false);
      },
    })
  ).current;

  if (recState === 'idle') {
    return (
      <View style={styles.micWrap} {...panResponder.panHandlers}>
        <View style={[styles.micBtn, disabled && { opacity: 0.5 }]}>
          <Ionicons name="mic" size={22} color="#FFF" />
        </View>
      </View>
    );
  }

  if (recState === 'locked') {
    return (
      <View style={styles.lockedBar}>
        <TouchableOpacity onPress={() => stopRecording(false)} style={styles.lockedIcon}>
          <Ionicons name="trash" size={20} color="#EF4444" />
        </TouchableOpacity>
        <View style={styles.lockedCenter}>
          <Text style={styles.recDot}>●</Text>
          <Text style={styles.recTimer}>{formatDuration(duration)}</Text>
          <View style={styles.waveRow}>
            {waveform.map((h, i) => (
              <View key={i} style={[styles.waveBar, { height: Math.max(3, h * 24) }]} />
            ))}
          </View>
        </View>
        <TouchableOpacity onPress={() => stopRecording(true)} style={styles.sendBtn}>
          <Ionicons name="send" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
    );
  }

  // Recording state
  return (
    <View style={styles.recordingBar}>
      <View style={styles.cancelHint}>
        <Ionicons name="arrow-back" size={12} color="#9CA3AF" />
        <Text style={styles.hintText}>Cancel</Text>
      </View>
      <View style={styles.recCenter}>
        <Text style={styles.recDot}>●</Text>
        <Text style={styles.recTimer}>{formatDuration(duration)}</Text>
      </View>
      <View style={styles.lockHint}>
        <Ionicons name="lock-closed" size={12} color="#9CA3AF" />
      </View>
      <Animated.View
        style={[styles.micDraggable, { transform: [{ translateX: dragX }, { translateY: dragY }] }]}
        {...panResponder.panHandlers}
      >
        <View style={styles.micBtnRed}>
          <Ionicons name="mic" size={22} color="#FFF" />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  micWrap: { padding: 4 },
  micBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  recordingBar: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 22, paddingHorizontal: 12, height: 48, gap: 8 },
  cancelHint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hintText: { fontSize: 12, color: '#9CA3AF' },
  recCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  recDot: { color: '#EF4444', fontSize: 14, fontWeight: '900' },
  recTimer: { fontSize: 13, fontWeight: '700', color: '#374151', fontVariant: ['tabular-nums'] },
  lockHint: { padding: 4 },
  micDraggable: { position: 'absolute', right: 4 },
  micBtnRed: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' },
  lockedBar: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 22, paddingHorizontal: 12, height: 48, gap: 8 },
  lockedIcon: { padding: 4 },
  lockedCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  waveRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  waveBar: { width: 3, borderRadius: 2, backgroundColor: ACCENT },
  sendBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
});
