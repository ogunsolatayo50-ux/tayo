import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../lib/api';
import UserAvatar from '../components/UserAvatar';

const ACCENT = '#2A9FD6';

interface User {
  id: string;
  fullName: string;
  phoneNumber: string;
  username?: string | null;
  avatarUrl?: string | null;
}

export default function NewChatScreen() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = { current: 0 };

  function handleSearch(q: string) {
    setQuery(q);
    clearTimeout(debounceRef.current);
    if (q.trim().length < 2) { setResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFetch(`/users?q=${encodeURIComponent(q.trim())}`, { auth: true });
        const data = await res.json();
        if (Array.isArray(data)) setResults(data);
      } catch { /* ignore */ } finally {
        setLoading(false);
      }
    }, 350) as unknown as number;
  }

  async function startChat(userId: string) {
    try {
      const res = await apiFetch('/chats', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({ participantId: userId }),
      });
      const data = await res.json();
      if (data.id) {
        router.replace({ pathname: '/chat/[id]', params: { id: data.id } });
      }
    } catch { /* ignore */ }
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.title}>New Chat</Text>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={handleSearch}
          placeholder="Search by name or phone…"
          placeholderTextColor="#9CA3AF"
          autoFocus
        />
        {loading && <ActivityIndicator size="small" color={ACCENT} />}
      </View>

      {results.length === 0 && query.trim().length >= 2 && !loading && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No users found for "{query}"</Text>
        </View>
      )}

      <FlatList
        data={results}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row} onPress={() => startChat(item.id)}>
            <UserAvatar name={item.fullName} avatarUrl={item.avatarUrl} size={44} />
            <View style={styles.rowInfo}>
              <Text style={styles.name}>{item.fullName}</Text>
              <Text style={styles.sub}>{item.username ? `@${item.username}` : item.phoneNumber}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#D1D5DB" />
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6', gap: 12 },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', margin: 12, backgroundColor: '#FFF', borderRadius: 14, paddingHorizontal: 12, gap: 8, borderWidth: 1, borderColor: '#E5E7EB', height: 44 },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937' },
  empty: { padding: 32, alignItems: 'center' },
  emptyText: { color: '#9CA3AF', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13, backgroundColor: '#FFF', gap: 12 },
  rowInfo: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: '#1F2937' },
  sub: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#F3F4F6', marginLeft: 76 },
});
