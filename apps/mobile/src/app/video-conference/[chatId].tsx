import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  ScrollView,
} from 'react-native';
import { useState, useEffect, useRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, CameraType } from 'expo-camera';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { getSocket } from '../../lib/socket';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';

type Quality = '240p' | '360p' | '480p' | '720p';

export default function VideoConferenceScreen() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { user } = useAuthStore();
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraType>(CameraType.front);
  const [quality, setQuality] = useState<Quality>('720p');
  const [showSettings, setShowSettings] = useState(false);
  const [duration, setDuration] = useState(0);
  const [participants, setParticipants] = useState([
    { id: user?.id ?? '', name: user?.fullName ?? 'You', isSpeaking: false, videoMuted: false },
  ]);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [hasAudioPermission, setHasAudioPermission] = useState<boolean | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    (async () => {
      const { status: camStatus } = await Camera.requestCameraPermissionsAsync();
      const { status: audStatus } = await Audio.requestPermissionsAsync();
      setHasCameraPermission(camStatus === 'granted');
      setHasAudioPermission(audStatus === 'granted');
    })();

    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);

    // Join conference via socket
    getSocket().then((socket) => {
      socket.emit('conference:join', { chatId, userId: user?.id });
      socket.on('conference:participantJoined', (p: { id: string; name: string }) => {
        setParticipants((prev) => [...prev, { ...p, isSpeaking: false, videoMuted: false }]);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      });
      socket.on('conference:participantLeft', ({ userId }: { userId: string }) => {
        setParticipants((prev) => prev.filter((p) => p.id !== userId));
      });
    });

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      getSocket().then((socket) => {
        socket.emit('conference:leave', { chatId, userId: user?.id });
        socket.off('conference:participantJoined');
        socket.off('conference:participantLeft');
      });
    };
  }, [chatId, user?.id]);

  function fmtDuration(s: number) {
    const h = Math.floor(s / 3600).toString().padStart(2, '0');
    const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${h}:${m}:${sec}`;
  }

  function toggleAudio() {
    setAudioMuted((m) => !m);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
  function toggleVideo() {
    setVideoMuted((m) => !m);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
  function flipCamera() {
    setCameraFacing((f) => f === CameraType.front ? CameraType.back : CameraType.front);
  }

  function leave() {
    Alert.alert('Leave Call', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => router.back() },
    ]);
  }

  const cols = Math.min(Math.ceil(Math.sqrt(participants.length)), 3);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Video Conference</Text>
            <Text style={styles.subtitle}>{fmtDuration(duration)} · {participants.length} participant{participants.length !== 1 ? 's' : ''}</Text>
          </View>
          <TouchableOpacity onPress={() => setShowSettings(!showSettings)} style={styles.settingsBtn}>
            <Ionicons name="settings-outline" size={22} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        </View>

        {/* Settings panel */}
        {showSettings && (
          <View style={styles.settingsPanel}>
            <Text style={styles.settingsLabel}>{t('call.quality')}:</Text>
            {(['240p', '360p', '480p', '720p'] as Quality[]).map((q) => (
              <TouchableOpacity
                key={q}
                onPress={() => setQuality(q)}
                style={[styles.qualityBtn, quality === q && styles.qualityBtnActive]}
              >
                <Text style={[styles.qualityText, quality === q && { color: '#FFF' }]}>{q}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Video grid */}
        <ScrollView contentContainerStyle={styles.gridScroll}>
          <View style={[styles.grid, { flexWrap: 'wrap' }]}>
            {participants.map((p, idx) => (
              <View key={p.id} style={[styles.tile, { width: cols === 1 ? '100%' : cols === 2 ? '49%' : '32%' }]}>
                {idx === 0 && !videoMuted && hasCameraPermission ? (
                  <Camera style={styles.camera} type={cameraFacing} />
                ) : (
                  <View style={styles.avatarTile}>
                    <View style={[styles.avatarCircle, p.isSpeaking && styles.speaking]}>
                      <Text style={styles.avatarLetter}>{p.name.charAt(0).toUpperCase()}</Text>
                    </View>
                  </View>
                )}
                <View style={styles.tileLabel}>
                  {(idx === 0 ? audioMuted : false) && (
                    <Ionicons name="mic-off" size={10} color="#EF4444" style={{ marginRight: 4 }} />
                  )}
                  <Text style={styles.tileName} numberOfLines={1}>{idx === 0 ? 'You' : p.name}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Controls */}
        <View style={styles.controls}>
          <ControlBtn
            icon={audioMuted ? 'mic-off' : 'mic'}
            label={audioMuted ? t('call.unmute') : t('call.mute')}
            onPress={toggleAudio}
            active={!audioMuted}
          />
          <ControlBtn
            icon={videoMuted ? 'videocam-off' : 'videocam'}
            label={videoMuted ? 'Start Video' : 'Stop Video'}
            onPress={toggleVideo}
            active={!videoMuted}
          />
          <ControlBtn
            icon="camera-reverse-outline"
            label="Flip"
            onPress={flipCamera}
            active={true}
          />
          <TouchableOpacity style={styles.leaveBtn} onPress={leave}>
            <Ionicons name="call" size={22} color="#FFF" style={{ transform: [{ rotate: '135deg' }] }} />
            <Text style={styles.leaveBtnText}>{t('call.leave')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

function ControlBtn({ icon, label, onPress, active }: { icon: string; label: string; onPress: () => void; active: boolean }) {
  return (
    <TouchableOpacity style={[styles.controlBtn, !active && styles.controlBtnMuted]} onPress={onPress}>
      <Ionicons name={icon as 'mic'} size={22} color="#FFF" />
      <Text style={styles.controlBtnLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F1117' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  title: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  subtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 },
  settingsBtn: { padding: 8 },
  settingsPanel: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)', gap: 8 },
  settingsLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  qualityBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.1)' },
  qualityBtnActive: { backgroundColor: ACCENT },
  qualityText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  gridScroll: { flexGrow: 1, padding: 4 },
  grid: { flexDirection: 'row', gap: 4 },
  tile: { aspectRatio: 16 / 9, backgroundColor: '#1C1F28', borderRadius: 12, overflow: 'hidden', position: 'relative', marginBottom: 4 },
  camera: { flex: 1 },
  avatarTile: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  avatarCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  speaking: { borderWidth: 2, borderColor: '#22C55E' },
  avatarLetter: { color: '#FFF', fontSize: 22, fontWeight: '700' },
  tileLabel: { position: 'absolute', bottom: 8, left: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  tileName: { color: '#FFF', fontSize: 11 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', gap: 12 },
  controlBtn: { alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)' },
  controlBtnMuted: { backgroundColor: '#EF4444' },
  controlBtnLabel: { color: '#FFF', fontSize: 9, marginTop: 4 },
  leaveBtn: { alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: 18, backgroundColor: '#EF4444' },
  leaveBtnText: { color: '#FFF', fontSize: 9, marginTop: 4 },
});
