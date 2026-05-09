import { useEffect } from 'react';
import QuickActions from 'expo-quick-actions';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

/**
 * Registers app icon hold (3D Touch / App Shortcuts) handlers.
 * Call this once in the root layout.
 */
export function useQuickActions() {
  useEffect(() => {
    // Set up quick actions (shown on app icon long-press / 3D touch)
    QuickActions.setItems([
      {
        id: 'com.babble.voiceMessage',
        title: 'Voice Message',
        subtitle: 'Record & send a voice message',
        icon: 'mic',
        userInfo: { type: 'voiceMessage' },
      },
      {
        id: 'com.babble.newChat',
        title: 'New Chat',
        subtitle: 'Start a new conversation',
        icon: 'compose',
        userInfo: { type: 'newChat' },
      },
      {
        id: 'com.babble.videoCall',
        title: 'Video Call',
        subtitle: 'Start a video conference',
        icon: 'videocam',
        userInfo: { type: 'videoCall' },
      },
    ]).catch(() => {});

    const sub = QuickActions.addListener((action) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      switch (action.id) {
        case 'com.babble.voiceMessage':
          router.push('/voice-quick-record');
          break;
        case 'com.babble.newChat':
          router.push('/(tabs)/chats');
          break;
        case 'com.babble.videoCall':
          router.push('/(tabs)/calls');
          break;
      }
    });

    return () => sub.remove();
  }, []);
}
