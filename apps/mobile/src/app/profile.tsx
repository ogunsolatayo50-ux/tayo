import {
  View, Text, TouchableOpacity, TextInput, StyleSheet,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiFetch, apiUrl, getToken } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import UserAvatar from '../components/UserAvatar';
import { t } from '../i18n';

const ACCENT = '#2A9FD6';

export default function ProfileScreen() {
  const { user, updateUser } = useAuthStore();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await apiFetch('/users/me/profile', {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ fullName: fullName.trim(), username: username.trim() || undefined, bio: bio.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Save failed');
      await updateUser({ fullName: data.fullName, username: data.username, bio: data.bio });
      Alert.alert('Saved', 'Profile updated successfully');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarChange() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      const asset = result.assets[0];
      const form = new FormData();
      form.append('avatar', { uri: asset.uri, name: 'avatar.jpg', type: 'image/jpeg' } as unknown as Blob);
      const token = await getToken();
      const res = await fetch(apiUrl('/users/me/avatar'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token ?? ''}` },
        body: form,
      });
      const data = await res.json();
      if (data.avatarUrl) await updateUser({ avatarUrl: data.avatarUrl });
    } catch {
      Alert.alert('Error', 'Could not upload photo');
    } finally {
      setUploading(false);
    }
  }

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.title}>{t('profile.edit')}</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
          {saving
            ? <ActivityIndicator size="small" color={ACCENT} />
            : <Text style={styles.saveBtnText}>{t('profile.save')}</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Avatar */}
        <View style={styles.avatarWrap}>
          <TouchableOpacity onPress={handleAvatarChange} disabled={uploading}>
            <UserAvatar name={user?.fullName ?? '?'} avatarUrl={user?.avatarUrl} size={96} />
            <View style={styles.avatarOverlay}>
              {uploading
                ? <ActivityIndicator color="#FFF" />
                : <Ionicons name="camera" size={20} color="#FFF" />
              }
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Tap to change photo</Text>
        </View>

        <View style={styles.form}>
          {[
            { label: t('profile.title') + ' name', value: fullName, setter: setFullName, placeholder: 'Your full name' },
            { label: t('auth.username'), value: username, setter: setUsername, placeholder: 'username (optional)' },
          ].map(({ label, value, setter, placeholder }) => (
            <View key={label} style={styles.field}>
              <Text style={styles.label}>{label}</Text>
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={setter}
                placeholder={placeholder}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          ))}

          <View style={styles.field}>
            <Text style={styles.label}>{t('profile.bio')}</Text>
            <TextInput
              style={[styles.input, { height: 96, textAlignVertical: 'top' }]}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell people about yourself…"
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={160}
            />
            <Text style={styles.charCount}>{bio.length}/160</Text>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={16} color="#9CA3AF" />
            <Text style={styles.infoText}>{user?.phoneNumber}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: '#1F2937' },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: ACCENT },
  saveBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  scroll: { padding: 24 },
  avatarWrap: { alignItems: 'center', marginBottom: 28 },
  avatarOverlay: { position: 'absolute', bottom: 0, right: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF' },
  avatarHint: { fontSize: 12, color: '#9CA3AF', marginTop: 8 },
  form: { gap: 16 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151' },
  input: { backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1.5, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#1F2937' },
  charCount: { fontSize: 11, color: '#9CA3AF', textAlign: 'right' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#FFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB' },
  infoText: { fontSize: 15, color: '#6B7280' },
});
