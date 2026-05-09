import { View, Text, Image, StyleSheet } from 'react-native';

interface Props {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}

const ACCENT = '#2A9FD6';

const BG_COLORS = ['#3B82F6', '#8B5CF6', '#EF4444', '#10B981', '#F59E0B', '#EC4899', '#06B6D4'];

function colorFor(name: string): string {
  let sum = 0;
  for (const c of name) sum += c.charCodeAt(0);
  return BG_COLORS[sum % BG_COLORS.length];
}

export default function UserAvatar({ name, avatarUrl, size = 40 }: Props) {
  const radius = size / 2;
  const fontSize = size * 0.38;

  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={{ width: size, height: size, borderRadius: radius }}
        resizeMode="cover"
      />
    );
  }

  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: radius, backgroundColor: colorFor(name) },
      ]}
    >
      <Text style={[styles.letter, { fontSize }]}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: '#FFFFFF', fontWeight: '700' },
});
