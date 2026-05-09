import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';

export default function LoginScreen() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [useOtp, setUseOtp] = useState(false);
  const login = useAuthStore((s) => s.login);

  async function handlePasswordLogin() {
    if (!identifier.trim()) { Alert.alert('Error', 'Enter your phone or username'); return; }
    setLoading(true);
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password: password || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Login failed');
      await login(data.user, data.accessToken);
      router.replace('/(tabs)/chats');
    } catch (err) {
      Alert.alert('Login Failed', err instanceof Error ? err.message : 'Please try again');
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpLogin() {
    const phone = identifier.trim();
    if (!phone.match(/^\+[1-9]\d{6,14}$/)) {
      Alert.alert('Error', 'Enter a valid phone number in E.164 format (e.g. +1234567890)');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/auth/otp/send', { method: 'POST', body: JSON.stringify({ phoneNumber: phone }) });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message ?? 'Could not send OTP'); }
      router.push({ pathname: '/(auth)/verify', params: { phone, mode: 'login' } });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to send code');
    } finally {
      setLoading(false);
    }
  }

  async function handleBiometric() {
    const { success } = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Log in to Babble',
      fallbackLabel: 'Use passcode',
    });
    if (success) {
      const { isAuthenticated } = useAuthStore.getState();
      if (isAuthenticated) router.replace('/(tabs)/chats');
      else Alert.alert('Error', 'No saved session. Please log in manually first.');
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <LinearGradient colors={['#EFF9FF', '#FFFFFF']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Logo */}
          <View style={styles.logoWrap}>
            <View style={styles.logoCircle}>
              <Ionicons name="chatbubble-ellipses" size={40} color="#FFFFFF" />
            </View>
            <Text style={styles.appName}>Babble</Text>
            <Text style={styles.tagline}>{t('app.tagline')}</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('auth.login')}</Text>

            <View style={styles.field}>
              <Text style={styles.label}>{useOtp ? t('auth.phone') : t('auth.loginWith')}</Text>
              <View style={styles.inputWrap}>
                <Ionicons name={useOtp ? 'call-outline' : 'person-outline'} size={18} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder={useOtp ? '+1 234 567 8900' : 'Phone or username'}
                  placeholderTextColor="#9CA3AF"
                  keyboardType={useOtp ? 'phone-pad' : 'default'}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            {!useOtp && (
              <View style={styles.field}>
                <Text style={styles.label}>{t('auth.password')} <Text style={styles.optional}>(optional)</Text></Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="lock-closed-outline" size={18} color="#9CA3AF" style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { paddingRight: 40 }]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                    <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={18} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.disabled]}
              onPress={useOtp ? handleOtpLogin : handlePasswordLogin}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#FFF" />
                : <Text style={styles.primaryBtnText}>{useOtp ? t('auth.sendOtp') : t('auth.login')}</Text>
              }
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setUseOtp(!useOtp)} style={styles.toggleBtn}>
              <Text style={styles.toggleText}>
                {useOtp ? 'Use password instead' : 'Use phone OTP instead'}
              </Text>
            </TouchableOpacity>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t('auth.orContinueWith')}</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity style={styles.biometricBtn} onPress={handleBiometric}>
              <Ionicons name="finger-print" size={22} color={ACCENT} />
              <Text style={styles.biometricText}>{t('auth.biometric')}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => router.push('/(auth)/signup')} style={styles.footer}>
            <Text style={styles.footerText}>
              {t('auth.noAccount')}{' '}
              <Text style={styles.footerLink}>{t('auth.signup')}</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  logoWrap: { alignItems: 'center', marginBottom: 32 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
  },
  appName: { fontSize: 32, fontWeight: '900', color: '#1F2937', marginTop: 12 },
  tagline: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 24, padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 4,
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: '#1F2937', marginBottom: 20 },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  optional: { color: '#9CA3AF', fontWeight: '400' },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14,
    backgroundColor: '#F9FAFB', paddingHorizontal: 12,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, height: 48, fontSize: 15, color: '#1F2937' },
  eyeBtn: { padding: 4 },
  primaryBtn: {
    backgroundColor: ACCENT, borderRadius: 14, height: 52,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  disabled: { opacity: 0.6 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  toggleBtn: { alignItems: 'center', marginTop: 12 },
  toggleText: { color: ACCENT, fontSize: 13, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E5E7EB' },
  dividerText: { marginHorizontal: 12, fontSize: 12, color: '#9CA3AF' },
  biometricBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14,
    height: 52, backgroundColor: '#F9FAFB',
  },
  biometricText: { fontSize: 15, fontWeight: '600', color: ACCENT },
  footer: { alignItems: 'center', marginTop: 24 },
  footerText: { fontSize: 14, color: '#6B7280' },
  footerLink: { color: ACCENT, fontWeight: '700' },
});
