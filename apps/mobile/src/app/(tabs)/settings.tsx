import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Switch, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import UserAvatar from '../../components/UserAvatar';
import { LANGUAGES, setLocale, getCurrentLocale, type LocaleCode } from '../../i18n';
import { t } from '../../i18n';
import { disconnectSocket } from '../../lib/socket';

const ACCENT = '#2A9FD6';

export default function SettingsTab() {
  const { user, logout } = useAuthStore();
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLocale());

  async function handleLogout() {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out', style: 'destructive', onPress: async () => {
          try { await apiFetch('/auth/logout', { method: 'DELETE', auth: true }); } catch { /* ignore */ }
          disconnectSocket();
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  async function selectLanguage(code: LocaleCode) {
    await setLocale(code);
    setCurrentLang(code);
    setShowLanguagePicker(false);
  }

  const langConfig = LANGUAGES.find((l) => l.code === currentLang);

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t('settings.title')}</Text>
        </View>

        {/* Profile section */}
        <TouchableOpacity style={styles.profileRow} onPress={() => router.push('/profile')}>
          <UserAvatar name={user?.fullName ?? '?'} avatarUrl={user?.avatarUrl} size={56} />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.fullName}</Text>
            <Text style={styles.profilePhone}>{user?.phoneNumber}</Text>
            {user?.username && <Text style={styles.profileUsername}>@{user.username}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </TouchableOpacity>

        {/* Settings sections */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>

          <SettingRow
            icon="notifications"
            label={t('settings.notifications')}
            right={<Switch value={notifEnabled} onValueChange={setNotifEnabled} trackColor={{ true: ACCENT }} />}
          />

          <TouchableOpacity onPress={() => setShowLanguagePicker(!showLanguagePicker)}>
            <SettingRow
              icon="language"
              label={t('settings.language')}
              right={
                <View style={styles.langBadge}>
                  <Text style={styles.langFlag}>{langConfig?.flag}</Text>
                  <Text style={styles.langLabel}>{langConfig?.english}</Text>
                  <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />
                </View>
              }
            />
          </TouchableOpacity>

          {showLanguagePicker && (
            <View style={styles.langPicker}>
              {LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[styles.langOption, currentLang === lang.code && styles.langOptionActive]}
                  onPress={() => selectLanguage(lang.code)}
                >
                  <Text style={styles.langFlag}>{lang.flag}</Text>
                  <Text style={styles.langOptionText}>{lang.label}</Text>
                  <Text style={styles.langOptionEn}>{lang.english}</Text>
                  {currentLang === lang.code && (
                    <Ionicons name="checkmark" size={16} color={ACCENT} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          <SettingRow icon="lock-closed" label={t('settings.privacy')} onPress={() => {}} />
          <SettingRow icon="shield-checkmark" label={t('settings.security')} onPress={() => {}} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>
          <SettingRow icon="information-circle" label={t('settings.about')} onPress={() => {}} />
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          <Text style={styles.logoutText}>{t('settings.logout')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingRow({ icon, label, right, onPress }: {
  icon: string; label: string;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity style={styles.settingRow} onPress={onPress} activeOpacity={onPress ? 0.7 : 1}>
      <View style={styles.settingIcon}>
        <Ionicons name={icon as 'lock-closed'} size={18} color={ACCENT} />
      </View>
      <Text style={styles.settingLabel}>{label}</Text>
      <View style={styles.settingRight}>
        {right ?? <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1F2937' },
  profileRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 16, gap: 14, marginTop: 16, marginHorizontal: 16, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 17, fontWeight: '700', color: '#1F2937' },
  profilePhone: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  profileUsername: { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
  section: { marginTop: 20, marginHorizontal: 16, backgroundColor: '#FFF', borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  sectionTitle: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, fontSize: 12, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#F9FAFB' },
  settingIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#EFF9FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  settingLabel: { flex: 1, fontSize: 15, color: '#1F2937', fontWeight: '500' },
  settingRight: { alignItems: 'center', justifyContent: 'center' },
  langBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  langFlag: { fontSize: 18 },
  langLabel: { fontSize: 13, color: '#6B7280' },
  langPicker: { maxHeight: 300, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  langOption: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  langOptionActive: { backgroundColor: '#EFF9FF' },
  langOptionText: { flex: 1, fontSize: 14, color: '#1F2937', fontWeight: '500' },
  langOptionEn: { fontSize: 12, color: '#9CA3AF' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, margin: 24, padding: 16, borderRadius: 16, backgroundColor: '#FFF', borderWidth: 1.5, borderColor: '#FECACA' },
  logoutText: { fontSize: 16, fontWeight: '700', color: '#EF4444' },
});
