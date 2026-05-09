import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration } from '../lib/time';

const ACCENT = '#2A9FD6';

interface Props {
  uri: string;
  duration: number;
  isMine: boolean;
}

export default function VoicePlayer({ uri, duration, isMine }: Props) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => { soundRef.current?.unloadAsync(); };
  }, []);

  async function togglePlay() {
    if (playing) {
      await soundRef.current?.pauseAsync();
      setPlaying(false);
      return;
    }
    if (!soundRef.current) {
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true },
        (status: AVPlaybackStatus) => {
          if (!status.isLoaded) return;
          setProgress((status.positionMillis ?? 0) / (status.durationMillis ?? 1));
          setCurrent(Math.floor((status.positionMillis ?? 0) / 1000));
          if (status.didJustFinish) {
            setPlaying(false);
            setProgress(0);
            setCurrent(0);
          }
        },
      );
      soundRef.current = sound;
    } else {
      await soundRef.current.playAsync();
    }
    setPlaying(true);
  }

  const barColor = isMine ? 'rgba(255,255,255,0.5)' : '#E5E7EB';
  const activeBar = isMine ? '#FFF' : ACCENT;

  return (
    <View style={styles.row}>
      <TouchableOpacity onPress={togglePlay} style={[styles.playBtn, { backgroundColor: isMine ? 'rgba(255,255,255,0.2)' : '#EFF9FF' }]}>
        <Ionicons name={playing ? 'pause' : 'play'} size={18} color={isMine ? '#FFF' : ACCENT} />
      </TouchableOpacity>
      <View style={styles.track}>
        <View style={styles.bars}>
          {Array.from({ length: 30 }).map((_, i) => {
            const filled = i / 30 < progress;
            return (
              <View key={i} style={[styles.bar, { backgroundColor: filled ? activeBar : barColor, height: 4 + Math.sin(i * 0.9) * 8 + 8 }]} />
            );
          })}
        </View>
        <Text style={[styles.timer, { color: isMine ? 'rgba(255,255,255,0.8)' : '#6B7280' }]}>
          {playing ? formatDuration(current) : formatDuration(duration)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 180 },
  playBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1 },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 28, marginBottom: 2 },
  bar: { width: 3, borderRadius: 2 },
  timer: { fontSize: 11 },
});
