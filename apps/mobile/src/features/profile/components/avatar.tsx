import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useSignedUrl } from '@/lib/storage';
import { colors } from '@/theme/tokens';
import { AVATAR_URL_TTL_SECONDS } from '../api';

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Foto do perfil (bucket privado via URL assinada) ou iniciais. */
export function Avatar({
  name,
  path,
  size = 84,
}: {
  name: string;
  path: string | null | undefined;
  size?: number;
}) {
  const url = useSignedUrl('avatars', path, AVATAR_URL_TTL_SECONDS);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (url.data) {
    return (
      <Image
        // A URL assinada muda a cada renovação; o caminho identifica a imagem no cache.
        source={{ uri: url.data, cacheKey: path ?? undefined }}
        style={[styles.base, shape]}
        accessibilityLabel={`Foto de ${name}`}
        contentFit="cover"
      />
    );
  }
  return (
    <View style={[styles.base, styles.fallback, shape]}>
      <Text variant="title" color={colors.primary} style={{ fontSize: size * 0.32 }}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.primarySoft },
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
