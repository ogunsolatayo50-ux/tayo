import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  StyleSheet, RefreshControl, ActivityIndicator,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import UserAvatar from '../../components/UserAvatar';
import { t } from '../../i18n';
import { formatChatTime } from '../../lib/time';

const ACCENT = '#2A9FD6';

interface Chat {
  id: string;
  isGroup: boolean;
  name: string | null;
  avatarUrl?: string | null;
  lastMessage?: { text?: string; createdAt: string } | null;
  unreadCount: number;
  members: Array<{ user: { id: string; fullName: string; avatarUrl?: string | null } }>;
}

export default function ChatsTab() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { user } = useAuthStore();
  const params = useLocalSearchParams<{ newChat?: string }>();

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/chats', { auth: true });
      const data = await res.json();
      if (Array.isArray(data)) setChats(data);
    } catch { /* ignore */ } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (params.newChat === 'true') setShowNew(true);
  }, [params.newChat]);

  const [showNew, setShowNew] = useState(false);

  const filtered = chats.filter((c) => {
    const name = getChatName(c, user?.id ?? '');
    return name.toLowerCase().includes(search.toLowerCase());
  });

  function getChatName(chat: Chat, myId: string): string {
    if (chat.isGroup) return chat.name ?? 'Group';
    const other = chat.members.find((m) => m.user.id !== myId);
    return other?.user.fullName ?? 'Chat';
  }

  function getChatAvatar(chat: Chat, myId: string): string | null | undefined {
    if (chat.isGroup) return chat.avatarUrl;
    return chat.members.find((m) => m.user.id !== myId)?.user.avatarUrl;
  }

  function renderChat({ item }: { item: Chat }) {
    const name = getChatName(item, user?.id ?? '');
    const avatar = getChatAvatar(item, user?.id ?? '');
    const lastMsg = item.lastMessage?.text ?? '';
    const time = item.lastMessage?.createdAt ? formatChatTime(item.lastMessage.createdAt) : '';

    return (
      <TouchableOpacity
        style={styles.chatRow}
        onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
        activeOpacity={0.7}
      >
        <UserAvatar name={name} avatarUrl={avatar} size={50} />
        <View style={styles.chatInfo}>
          <View style={styles.chatTop}>
            <Text style={styles.chatName} numberOfLines={1}>{name}</Text>
            <Text style={styles.chatTime}>{time}</Text>
          </View>
          <View style={styles.chatBottom}>
            <Text style={styles.chatPreview} numberOfLines={1}>{lastMsg || 'Start chatting'}</Text>
            {item.unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('chat.title')}</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => router.push('/new-chat')}
        >
          <Ionicons name="create-outline" size={22} color={ACCENT} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color="#9CA3AF" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder={t('chat.searchChats')}
          placeholderTextColor="#9CA3AF"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="chatbubble-ellipses-outline" size={56} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>{t('chat.noChats')}</Text>
          <TouchableOpacity style={styles.startBtn} onPress={() => router.push('/new-chat')}>
            <Ionicons name="add" size={18} color="#FFF" />
            <Text style={styles.startBtnText}>{t('chat.newChat')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.id}
          renderItem={renderChat}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={ACCENT} />}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => router.push('/new-chat')}>
        <Ionicons name="chatbubble-ellipses" size={24} color="#FFF" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1F2937' },
  newBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', margin: 12, borderRadius: 14, paddingHorizontal: 12, borderWidth: 1, borderColor: '#E5E7EB', height: 44 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937' },
  chatRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFF' },
  chatInfo: { flex: 1, marginLeft: 14 },
  chatTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  chatName: { fontSize: 15, fontWeight: '700', color: '#1F2937', flex: 1, marginRight: 8 },
  chatTime: { fontSize: 12, color: '#9CA3AF' },
  chatBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chatPreview: { fontSize: 13, color: '#6B7280', flex: 1, marginRight: 8 },
  badge: { backgroundColor: ACCENT, borderRadius: 10, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  separator: { height: 1, backgroundColor: '#F3F4F6', marginLeft: 86 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginTop: 16, marginBottom: 20 },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: ACCENT, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14 },
  startBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  fab: { position: 'absolute', bottom: 20, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center', shadowColor: ACCENT, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
});
