import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiFetch, apiUrl } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuthStore } from '../../store/authStore';
import UserAvatar from '../../components/UserAvatar';
import VoiceRecorder from '../../components/VoiceRecorder';
import VoicePlayer from '../../components/VoicePlayer';
import { formatMessageTime } from '../../lib/time';
import { t } from '../../i18n';

const ACCENT = '#2A9FD6';

interface Message {
  id: string;
  text?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  voiceDuration?: number | null;
  createdAt: string;
  senderId: string;
  sender: { fullName: string; avatarUrl?: string | null };
  receipts?: Array<{ status: string }>;
}

interface Chat {
  id: string;
  isGroup: boolean;
  name: string | null;
  members: Array<{ user: { id: string; fullName: string; avatarUrl?: string | null } }>;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();
  const [chat, setChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [chatRes, msgRes] = await Promise.all([
        apiFetch(`/chats/${id}`, { auth: true }),
        apiFetch(`/messages/${id}`, { auth: true }),
      ]);
      const [chatData, msgData] = await Promise.all([chatRes.json(), msgRes.json()]);
      if (chatData.id) setChat(chatData);
      if (Array.isArray(msgData)) setMessages(msgData.reverse());
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }, [id]);

  // Socket setup
  useEffect(() => {
    loadData();
    let mounted = true;
    getSocket().then((socket) => {
      if (!mounted) return;
      socket.emit('joinChat', { chatId: id });

      socket.on('newMessage', (msg: Message) => {
        if (msg.senderId !== user?.id) {
          setMessages((prev) => [...prev, msg]);
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        }
      });

      socket.on('typingStart', ({ chatId, userId }: { chatId: string; userId: string }) => {
        if (chatId === id && userId !== user?.id) setOtherTyping(true);
      });

      socket.on('typingStop', ({ chatId, userId }: { chatId: string; userId: string }) => {
        if (chatId === id && userId !== user?.id) setOtherTyping(false);
      });
    });

    return () => {
      mounted = false;
      getSocket().then((socket) => {
        socket.off('newMessage');
        socket.off('typingStart');
        socket.off('typingStop');
        socket.emit('leaveChat', { chatId: id });
      });
    };
  }, [id, user?.id, loadData]);

  function handleTextChange(v: string) {
    setText(v);
    getSocket().then((socket) => {
      socket.emit('typingStart', { chatId: id });
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => socket.emit('typingStop', { chatId: id }), 2000);
    });
  }

  async function sendMessage() {
    if (!text.trim() || sending) return;
    const body = text.trim();
    setText('');
    setSending(true);
    try {
      const res = await apiFetch('/messages', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({ chatId: id, text: body }),
      });
      const msg = await res.json();
      if (msg.id) {
        setMessages((prev) => [...prev, msg]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        const socket = await getSocket();
        socket.emit('sendMessage', msg);
      }
    } catch { Alert.alert('Error', 'Failed to send'); } finally {
      setSending(false);
    }
  }

  async function sendVoice(uri: string, duration: number) {
    setSending(true);
    try {
      const form = new FormData();
      form.append('chatId', id);
      form.append('voiceDuration', String(duration));
      form.append('media', { uri, name: 'voice.m4a', type: 'audio/m4a' } as unknown as Blob);
      const token = await (await import('../../lib/api')).getToken();
      const res = await fetch(apiUrl('/messages'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const msg = await res.json();
      if (msg.id) setMessages((prev) => [...prev, msg]);
    } catch { Alert.alert('Error', 'Failed to send voice message'); } finally {
      setSending(false);
    }
  }

  async function pickMedia() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const form = new FormData();
      form.append('chatId', id);
      form.append('media', { uri: asset.uri, name: asset.fileName ?? 'media', type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
      const token = await (await import('../../lib/api')).getToken();
      const res = await fetch(apiUrl('/messages'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const msg = await res.json();
      if (msg.id) setMessages((prev) => [...prev, msg]);
    }
  }

  function getChatTitle(): string {
    if (!chat) return '';
    if (chat.isGroup) return chat.name ?? 'Group';
    return chat.members.find((m) => m.user.id !== user?.id)?.user.fullName ?? 'Chat';
  }

  function renderMessage({ item }: { item: Message }) {
    const isMine = item.senderId === user?.id;
    const isVoice = item.mediaType === 'audio' || item.voiceDuration != null;

    return (
      <View style={[styles.msgWrap, isMine ? styles.msgRight : styles.msgLeft]}>
        {!isMine && <UserAvatar name={item.sender.fullName} avatarUrl={item.sender.avatarUrl} size={28} />}
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
          {isVoice && item.mediaUrl ? (
            <VoicePlayer
              uri={apiUrl(item.mediaUrl)}
              duration={item.voiceDuration ?? 0}
              isMine={isMine}
            />
          ) : (
            <Text style={[styles.msgText, isMine && { color: '#FFF' }]}>{item.text}</Text>
          )}
          <Text style={[styles.msgTime, isMine && { color: 'rgba(255,255,255,0.7)' }]}>
            {formatMessageTime(item.createdAt)}
            {isMine && ' ✓✓'}
          </Text>
        </View>
      </View>
    );
  }

  const headerTitle = getChatTitle();

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#374151" />
        </TouchableOpacity>
        <UserAvatar name={headerTitle} avatarUrl={chat?.members.find((m) => m.user.id !== user?.id)?.user.avatarUrl} size={36} />
        <View style={styles.headerInfo}>
          <Text style={styles.headerName} numberOfLines={1}>{headerTitle}</Text>
          {otherTyping && <Text style={styles.typingText}>{t('chat.typing')}</Text>}
        </View>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => router.push({ pathname: '/video-conference/[chatId]', params: { chatId: id } })}
        >
          <Ionicons name="videocam-outline" size={22} color={ACCENT} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerBtn}>
          <Ionicons name="call-outline" size={22} color={ACCENT} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.center}><ActivityIndicator color={ACCENT} /></View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.msgList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />
      )}

      {/* Input */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.inputBar}>
          <TouchableOpacity onPress={pickMedia} style={styles.inputAction}>
            <Ionicons name="attach" size={22} color="#9CA3AF" />
          </TouchableOpacity>
          {text.length > 0 ? (
            <TextInput
              style={styles.textInput}
              value={text}
              onChangeText={handleTextChange}
              placeholder={t('chat.typeMessage')}
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={4000}
            />
          ) : (
            <View style={styles.textInputPlaceholder}>
              <Text style={styles.placeholderText}>{t('chat.typeMessage')}</Text>
            </View>
          )}
          {text.length > 0 ? (
            <TouchableOpacity
              style={[styles.sendBtn, sending && { opacity: 0.6 }]}
              onPress={sendMessage}
              disabled={sending}
            >
              <Ionicons name="send" size={18} color="#FFF" />
            </TouchableOpacity>
          ) : (
            <VoiceRecorder onSend={sendVoice} disabled={sending} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F3F4F6' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', gap: 10 },
  backBtn: { padding: 4 },
  headerInfo: { flex: 1 },
  headerName: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  typingText: { fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' },
  headerBtn: { padding: 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  msgList: { padding: 12, gap: 6 },
  msgWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 2 },
  msgLeft: { justifyContent: 'flex-start' },
  msgRight: { justifyContent: 'flex-end', flexDirection: 'row-reverse' },
  bubble: { maxWidth: '75%', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  bubbleMine: { backgroundColor: ACCENT, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: '#FFF', borderBottomLeftRadius: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  msgText: { fontSize: 15, color: '#1F2937', lineHeight: 20 },
  msgTime: { fontSize: 11, color: '#9CA3AF', marginTop: 4, alignSelf: 'flex-end' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', padding: 8, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#F3F4F6', gap: 8 },
  inputAction: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  textInput: { flex: 1, backgroundColor: '#F9FAFB', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: '#1F2937', maxHeight: 120, borderWidth: 1, borderColor: '#E5E7EB' },
  textInputPlaceholder: { flex: 1, backgroundColor: '#F9FAFB', borderRadius: 22, paddingHorizontal: 16, height: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  placeholderText: { color: '#9CA3AF', fontSize: 15 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
});
