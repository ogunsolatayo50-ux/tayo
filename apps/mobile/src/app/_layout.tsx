import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import QuickActions from 'expo-quick-actions';
import { router } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { initI18n } from '../i18n';

export default function RootLayout() {
  const [i18nReady, setI18nReady] = useState(false);
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    Promise.all([initI18n(), initialize()]).then(() => setI18nReady(true));
  }, [initialize]);

  // Handle app icon hold quick actions
  useEffect(() => {
    const sub = QuickActions.addListener((action) => {
      switch (action.id) {
        case 'com.babble.voiceMessage':
          router.push('/voice-quick-record');
          break;
        case 'com.babble.newChat':
          router.push('/(tabs)/chats?newChat=true');
          break;
        case 'com.babble.videoCall':
          router.push('/(tabs)/calls');
          break;
      }
    });
    return () => sub.remove();
  }, []);

  if (!i18nReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="chat/[id]" options={{ presentation: 'card' }} />
          <Stack.Screen name="voice-quick-record" options={{ presentation: 'modal' }} />
          <Stack.Screen name="video-conference/[chatId]" options={{ presentation: 'fullScreenModal' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
