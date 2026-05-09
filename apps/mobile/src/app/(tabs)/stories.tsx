import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Image, ActivityIndicator, Alert, Modal,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiFetch, apiUrl, getToken } from '../../lib/api';
import UserAvatar from '../../components/UserAvatar';
import { useAuthStore } from '../../store/authStore';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';

interface Story {
  id: string;
  mediaUrl?: string | null;
  text?: string | null;
  mediaType?: string | null;
  createdAt: string;
  expiresAt: string;
  viewCount: number;
  user: { id: string; fullName: string; avatarUrl?: string | null };
}

interface UserStoriesGroup {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  stories: Story[];
  seen: boolean;
}

export default function StoriesTab() {
  const { user } = useAuthStore();
  const [groups, setGroups] = useState<UserStoriesGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewer, setViewer] = useState<{ group: UserStoriesGroup; index: number } | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/stories', { auth: true });
      const data: Story[] = await res.json();
      if (!Array.isArray(data)) return;

      // Group by user
      const map = new Map<string, UserStoriesGroup>();
      for (const s of data) {
        const g = map.get(s.user.id) ?? {
          userId: s.user.id, userName: s.user.fullName,
          avatarUrl: s.user.avatarUrl, stories: [], seen: false,
        };
        g.stories.push(s);
        map.set(s.user.id, g);
      }
      setGroups(Array.from(map.values()));
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createStory() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.9,
    });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      const asset = result.assets[0];
      const form = new FormData();
      form.append('media', { uri: asset.uri, name: asset.fileName ?? 'story', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
      const token = await getToken();
      const res = await fetch(apiUrl('/stories'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token ?? ''}` },
        body: form,
      });
      if (!res.ok) throw new Error('Upload failed');
      load();
    } catch {
      Alert.alert('Error', 'Could not upload story');
    } finally {
      setUploading(false);
    }
  }

  function renderGroup({ item }: { item: UserStoriesGroup }) {
    const isMyStory = item.userId === user?.id;
    return (
      <TouchableOpacity
        style={styles.storyItem}
        onPress={() => setViewer({ group: item, index: 0 })}
      >
        <View style={[styles.storyRing, !item.seen && styles.storyRingUnseen]}>
          <UserAvatar name={item.userName} avatarUrl={item.avatarUrl} size={56} />
        </View>
        <Text style={styles.storyName} numberOfLines={1}>
          {isMyStory ? 'My Story' : item.userName.split(' ')[0]}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('stories.title')}</Text>
      </View>

      {/* Add story button */}
      <View style={styles.addRow}>
        <TouchableOpacity style={styles.addStoryBtn} onPress={createStory} disabled={uploading}>
          <View style={styles.addStoryCircle}>
            {uploading
              ? <ActivityIndicator size="small" color={ACCENT} />
              : <Ionicons name="add" size={28} color={ACCENT} />
            }
          </View>
          <Text style={styles.addStoryText}>{t('stories.create')}</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={ACCENT} /></View>
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="play-circle-outline" size={56} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>{t('stories.noStories')}</Text>
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(g) => g.userId}
          renderItem={renderGroup}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
          style={styles.storyList}
        />
      )}

      {/* Story viewer modal */}
      {viewer && (
        <Modal animationType="fade" statusBarTranslucent>
          <View style={styles.viewerContainer}>
            <View style={styles.viewerHeader}>
              <UserAvatar name={viewer.group.userName} avatarUrl={viewer.group.avatarUrl} size={36} />
              <Text style={styles.viewerName}>{viewer.group.userName}</Text>
              <TouchableOpacity onPress={() => setViewer(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
            <View style={styles.viewerProgress}>
              {viewer.group.stories.map((_, i) => (
                <View key={i} style={[styles.progressBar, i < viewer.index && styles.progressBarDone, i === viewer.index && styles.progressBarActive]} />
              ))}
            </View>
            {viewer.group.stories[viewer.index]?.mediaUrl && (
              <Image
                source={{ uri: apiUrl(viewer.group.stories[viewer.index].mediaUrl!) }}
                style={styles.viewerMedia}
                resizeMode="contain"
              />
            )}
            {viewer.group.stories[viewer.index]?.text && (
              <Text style={styles.viewerText}>{viewer.group.stories[viewer.index].text}</Text>
            )}
            <TouchableOpacity
              style={styles.viewerLeft}
              onPress={() => {
                if (viewer.index > 0) setViewer({ ...viewer, index: viewer.index - 1 });
              }}
            />
            <TouchableOpacity
              style={styles.viewerRight}
              onPress={() => {
                if (viewer.index < viewer.group.stories.length - 1) {
                  setViewer({ ...viewer, index: viewer.index + 1 });
                } else {
                  setViewer(null);
                }
              }}
            />
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1F2937' },
  addRow: { paddingHorizontal: 16, paddingTop: 12 },
  addStoryBtn: { alignItems: 'center', width: 72 },
  addStoryCircle: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#E5E7EB', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF' },
  addStoryText: { fontSize: 12, color: '#6B7280', marginTop: 6, textAlign: 'center' },
  storyList: { marginTop: 8 },
  storyItem: { alignItems: 'center', marginRight: 16, width: 72 },
  storyRing: { padding: 2, borderRadius: 30, borderWidth: 2, borderColor: '#E5E7EB' },
  storyRingUnseen: { borderColor: ACCENT },
  storyName: { fontSize: 12, color: '#374151', marginTop: 6, textAlign: 'center', fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151' },
  viewerContainer: { flex: 1, backgroundColor: '#000' },
  viewerHeader: { position: 'absolute', top: 50, left: 16, right: 16, zIndex: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  viewerName: { flex: 1, color: '#FFF', fontSize: 15, fontWeight: '600' },
  closeBtn: { padding: 8 },
  viewerProgress: { position: 'absolute', top: 44, left: 8, right: 8, flexDirection: 'row', gap: 3, zIndex: 10 },
  progressBar: { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 1 },
  progressBarDone: { backgroundColor: '#FFF' },
  progressBarActive: { backgroundColor: '#FFF' },
  viewerMedia: { flex: 1, width: '100%' },
  viewerText: { position: 'absolute', bottom: 100, left: 20, right: 20, color: '#FFF', fontSize: 18, fontWeight: '600', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  viewerLeft: { position: 'absolute', left: 0, top: 100, bottom: 100, width: '40%' },
  viewerRight: { position: 'absolute', right: 0, top: 100, bottom: 100, width: '40%' },
});
