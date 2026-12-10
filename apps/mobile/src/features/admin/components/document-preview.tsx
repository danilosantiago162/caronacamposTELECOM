import { SIGNED_URL_TTL_SECONDS } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Banner, Button, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { createSignedUrl, useSignedUrl } from '@/lib/storage';
import { colors, radius, spacing } from '@/theme/tokens';
import { isPdf } from '../api';

/**
 * Visualiza o arquivo do documento por URL assinada de 60 s (bucket privado).
 * Imagem: prévia na tela (toque abre em tela cheia). PDF: abre no visualizador do aparelho.
 */
export function DocumentPreview({ path }: { path: string }) {
  const pdf = isPdf(path);
  const url = useSignedUrl('documents', pdf ? null : path, SIGNED_URL_TTL_SECONDS);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openExternal = async () => {
    setError(null);
    setOpening(true);
    try {
      // Sempre gera uma URL nova: a da prévia pode estar perto de vencer.
      await Linking.openURL(await createSignedUrl('documents', path, SIGNED_URL_TTL_SECONDS));
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {pdf ? (
        <View style={styles.pdf}>
          <MaterialCommunityIcons name="file-pdf-box" size={48} color={colors.danger} />
          <Text color={colors.textMuted}>Documento em PDF</Text>
        </View>
      ) : url.isPending ? (
        <View style={styles.pdf}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : url.data ? (
        <Pressable
          onPress={openExternal}
          accessibilityRole="imagebutton"
          accessibilityLabel="Abrir documento em tela cheia"
        >
          <Image
            source={{ uri: url.data, cacheKey: path }}
            style={styles.image}
            contentFit="contain"
          />
        </Pressable>
      ) : null}
      {(url.isError || error) && (
        <Banner tone="error" message={error ?? toUserMessage(url.error)} />
      )}
      <Button
        variant="secondary"
        title={pdf ? 'Abrir PDF' : 'Abrir em tela cheia'}
        loading={opening}
        onPress={openExternal}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  image: {
    width: '100%',
    height: 340,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  pdf: {
    height: 140,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
