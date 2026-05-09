import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  StyleSheet, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ExpoContacts from 'expo-contacts';
import { apiFetch } from '../../lib/api';
import UserAvatar from '../../components/UserAvatar';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';

interface Contact {
  id: string;
  name: string;
  phoneNumber: string;
  contactUserId?: string | null;
  inviteStatus: string;
  contactUser?: { id: string; fullName: string; avatarUrl?: string | null } | null;
}

export default function ContactsTab() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/contacts', { auth: true });
      const data = await res.json();
      if (Array.isArray(data)) setContacts(data);
    } catch { /* ignore */ } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function syncPhoneContacts() {
    const { status } = await ExpoContacts.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Contacts access is required to sync.');
      return;
    }
    setSyncing(true);
    try {
      const { data } = await ExpoContacts.getContactsAsync({
        fields: [ExpoContacts.Fields.PhoneNumbers, ExpoContacts.Fields.Name],
      });
      const mapped = data
        .filter((c) => c.phoneNumbers?.length)
        .flatMap((c) =>
          (c.phoneNumbers ?? []).map((p) => ({
            name: c.name ?? 'Unknown',
            phoneNumber: p.number ?? '',
          })),
        )
        .filter((c) => c.phoneNumber);

      const res = await apiFetch('/contacts/sync', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({ contacts: mapped.slice(0, 500) }),
      });
      const result = await res.json();
      Alert.alert('Sync Complete', `Found ${result.onBabble} contacts on Babble.`);
      load();
    } catch {
      Alert.alert('Error', 'Could not sync contacts');
    } finally {
      setSyncing(false);
    }
  }

  async function inviteContact(contactId: string) {
    await apiFetch(`/contacts/${contactId}/invite`, { method: 'POST', auth: true });
    setContacts((prev) => prev.map((c) => c.id === contactId ? { ...c, inviteStatus: 'pending' } : c));
  }

  const filtered = contacts.filter(
    (c) => c.name.toLowerCase().includes(search.toLowerCase()) || c.phoneNumber.includes(search),
  );

  const babbleContacts = filtered.filter((c) => !!c.contactUserId);
  const others = filtered.filter((c) => !c.contactUserId);

  function renderContact({ item }: { item: Contact }) {
    const isPending = item.inviteStatus === 'pending';
    return (
      <View style={styles.row}>
        <UserAvatar name={item.name} avatarUrl={item.contactUser?.avatarUrl} size={44} />
        <View style={styles.rowInfo}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.phone}>{item.phoneNumber}</Text>
          {!item.contactUserId && <Text style={styles.notOnApp}>Not on Babble yet</Text>}
        </View>
        {item.contactUserId ? (
          <TouchableOpacity style={styles.actionBtn}>
            <Ionicons name="chatbubble-ellipses" size={18} color={ACCENT} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.inviteBtn, isPending && { opacity: 0.5 }]}
            onPress={() => inviteContact(item.id)}
            disabled={isPending}
          >
            <Text style={styles.inviteBtnText}>{isPending ? t('contacts.invited') : t('contacts.invite')}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('contacts.title')}</Text>
        <TouchableOpacity
          style={[styles.syncBtn, syncing && { opacity: 0.6 }]}
          onPress={syncPhoneContacts}
          disabled={syncing}
        >
          {syncing
            ? <ActivityIndicator size="small" color={ACCENT} />
            : <>
                <Ionicons name="sync" size={16} color={ACCENT} />
                <Text style={styles.syncText}>{t('contacts.sync')}</Text>
              </>
          }
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search contacts…"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={ACCENT} /></View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="people-outline" size={56} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>{t('contacts.noContacts')}</Text>
          <TouchableOpacity style={styles.syncBigBtn} onPress={syncPhoneContacts}>
            <Ionicons name="sync" size={18} color="#FFF" />
            <Text style={styles.syncBigBtnText}>{t('contacts.sync')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={[
            ...(babbleContacts.length > 0 ? [{ type: 'header', label: `On Babble (${babbleContacts.length})`, id: 'h1' }] : []),
            ...babbleContacts.map((c) => ({ ...c, type: 'item' })),
            ...(others.length > 0 ? [{ type: 'header', label: `Invite to Babble (${others.length})`, id: 'h2' }] : []),
            ...others.map((c) => ({ ...c, type: 'item' })),
          ]}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            if (item.type === 'header') {
              return <Text style={styles.sectionHeader}>{(item as { label: string }).label}</Text>;
            }
            return renderContact({ item: item as Contact });
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={ACCENT} />}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1F2937' },
  syncBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#EFF9FF' },
  syncText: { color: ACCENT, fontSize: 13, fontWeight: '600' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', margin: 12, borderRadius: 14, paddingHorizontal: 12, gap: 8, borderWidth: 1, borderColor: '#E5E7EB', height: 44 },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937' },
  sectionHeader: { paddingHorizontal: 20, paddingVertical: 8, fontSize: 12, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5, backgroundColor: '#F9FAFB' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', gap: 12 },
  rowInfo: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: '#1F2937' },
  phone: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  notOnApp: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  actionBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EFF9FF', alignItems: 'center', justifyContent: 'center' },
  inviteBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: '#F3F4F6' },
  inviteBtnText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151' },
  syncBigBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: ACCENT, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14 },
  syncBigBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
