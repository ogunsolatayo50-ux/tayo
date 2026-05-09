import {
  View, Text, TextInput, TouchableOpacity, ActivityIndicator,
  Alert, StyleSheet, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';
const OTP_LENGTH = 6;

export default function VerifyScreen() {
  const { phone, mode } = useLocalSearchParams<{ phone: string; mode: 'login' | 'signup' }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const inputRef = useRef<TextInput>(null);
  const login = useAuthStore((s) => s.login);

  useEffect(() => {
    inputRef.current?.focus();
    const timer = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleVerify() {
    if (code.length !== OTP_LENGTH) { Alert.alert('Error', 'Enter the 6-digit code'); return; }
    setLoading(true);
    try {
      const res = await apiFetch('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: phone, otp: code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Verification failed');
      await login(data.user, data.accessToken);
      router.replace('/(tabs)/chats');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResendLoading(true);
    try {
      await apiFetch('/auth/otp/send', { method: 'POST', body: JSON.stringify({ phoneNumber: phone }) });
      setCountdown(60);
      setCode('');
    } catch {
      Alert.alert('Error', 'Could not resend code');
    } finally {
      setResendLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <LinearGradient colors={['#EFF9FF', '#FFFFFF']} style={styles.flex}>
        <View style={styles.container}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#374151" />
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="shield-checkmark" size={36} color={ACCENT} />
            </View>
            <Text style={styles.title}>Verify Phone</Text>
            <Text style={styles.subtitle}>
              We sent a 6-digit code to{'\n'}
              <Text style={{ fontWeight: '700', color: '#1F2937' }}>{phone}</Text>
            </Text>
          </View>

          <View style={styles.card}>
            {/* OTP digit boxes */}
            <View style={styles.otpRow}>
              {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.otpBox,
                    code.length === i && styles.otpBoxActive,
                    code.length > i && styles.otpBoxFilled,
                  ]}
                >
                  <Text style={styles.otpDigit}>{code[i] ?? ''}</Text>
                </View>
              ))}
              <TextInput
                ref={inputRef}
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                keyboardType="number-pad"
                maxLength={OTP_LENGTH}
                style={styles.hiddenInput}
                caretHidden
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, (loading || code.length < OTP_LENGTH) && { opacity: 0.6 }]}
              onPress={handleVerify}
              disabled={loading || code.length < OTP_LENGTH}
            >
              {loading
                ? <ActivityIndicator color="#FFF" />
                : <Text style={styles.primaryBtnText}>{t('auth.verifyOtp')}</Text>
              }
            </TouchableOpacity>

            <View style={styles.resendRow}>
              {countdown > 0 ? (
                <Text style={styles.resendText}>Resend code in {countdown}s</Text>
              ) : (
                <TouchableOpacity onPress={handleResend} disabled={resendLoading}>
                  {resendLoading
                    ? <ActivityIndicator size="small" color={ACCENT} />
                    : <Text style={styles.resendLink}>Resend code</Text>
                  }
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, padding: 24 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  header: { alignItems: 'center', marginBottom: 32 },
  iconCircle: {
    width: 72, height: 72, borderRadius: 24,
    backgroundColor: '#EFF9FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '800', color: '#1F2937' },
  subtitle: { fontSize: 14, color: '#6B7280', marginTop: 6, textAlign: 'center', lineHeight: 22 },
  card: {
    backgroundColor: '#FFF', borderRadius: 24, padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 4,
  },
  otpRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 24, position: 'relative' },
  otpBox: {
    width: 46, height: 56, borderRadius: 12,
    borderWidth: 2, borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB', alignItems: 'center', justifyContent: 'center',
  },
  otpBoxActive: { borderColor: ACCENT, backgroundColor: '#EFF9FF' },
  otpBoxFilled: { borderColor: ACCENT },
  otpDigit: { fontSize: 22, fontWeight: '700', color: '#1F2937' },
  hiddenInput: { position: 'absolute', opacity: 0, width: '100%', height: '100%' },
  primaryBtn: {
    backgroundColor: ACCENT, borderRadius: 14, height: 52,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  resendRow: { alignItems: 'center', marginTop: 16 },
  resendText: { fontSize: 13, color: '#9CA3AF' },
  resendLink: { fontSize: 13, color: ACCENT, fontWeight: '600' },
});
