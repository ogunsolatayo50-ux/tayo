import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../lib/api';
import UserAvatar from '../../components/UserAvatar';
import { formatChatTime } from '../../lib/time';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';

interface CallRecord {
  id: string;
  type: 'audio' | 'video';
  status: 'missed' | 'incoming' | 'outgoing';
  duration?: number;
  createdAt: string;
  participants: Array<{ user: { id: string; fullName: string; avatarUrl?: string | null } }>;
}

export default function CallsTab() {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/calls', { auth: true });
      const data = await res.json();
      if (Array.isArray(data)) setCalls(data);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function renderCall({ item }: { item: CallRecord }) {
    const other = item.participants[0]?.user;
    const isMissed = item.status === 'missed';
    const isOutgoing = item.status === 'outgoing';

    return (
      <View style={styles.row}>
        <UserAvatar name={other?.fullName ?? '?'} avatarUrl={other?.avatarUrl} size={44} />
        <View style={styles.rowInfo}>
          <Text style={styles.name}>{other?.fullName ?? 'Unknown'}</Text>
          <View style={styles.callMeta}>
            <Ionicons
              name={isOutgoing ? 'arrow-up' : 'arrow-down'}
              size={12}
              color={isMissed ? '#EF4444' : '#10B981'}
            />
            <Text style={[styles.status, isMissed && { color: '#EF4444' }]}>
              {isMissed ? 'Missed' : isOutgoing ? 'Outgoing' : 'Incoming'}
              {item.duration ? ` · ${Math.floor(item.duration / 60)}m` : ''}
            </Text>
          </View>
        </View>
        <View style={styles.rowRight}>
          <Text style={styles.time}>{formatChatTime(item.createdAt)}</Text>
          <TouchableOpacity style={styles.callBtn}>
            <Ionicons
              name={item.type === 'video' ? 'videocam' : 'call'}
              size={18}
              color={ACCENT}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('call.audio').replace(' call', 's')}</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={ACCENT} /></View>
      ) : calls.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="call-outline" size={56} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>No call history</Text>
          <Text style={styles.emptySubtitle}>Your call history will appear here</Text>
        </View>
      ) : (
        <FlatList
          data={calls}
          keyExtractor={(c) => c.id}
          renderItem={renderCall}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1F2937' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151' },
  emptySubtitle: { fontSize: 14, color: '#9CA3AF' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', gap: 12 },
  rowInfo: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: '#1F2937' },
  callMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  status: { fontSize: 13, color: '#6B7280' },
  rowRight: { alignItems: 'flex-end', gap: 8 },
  time: { fontSize: 12, color: '#9CA3AF' },
  callBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#EFF9FF', alignItems: 'center', justifyContent: 'center' },
  separator: { height: 1, backgroundColor: '#F3F4F6', marginLeft: 76 },
});
