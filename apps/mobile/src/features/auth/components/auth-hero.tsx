import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui';
import { colors, spacing } from '@/theme/tokens';

/** Cabeçalho azul-marinho com o "trajeto" decorativo do mockup. */
export function AuthHero({ subtitle }: { subtitle?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { paddingTop: insets.top + spacing.xl }]}>
      <View style={styles.route} pointerEvents="none">
        <View style={styles.startDot} />
        <View style={styles.lineH} />
        <View style={styles.lineV} />
        <View style={styles.endDot} />
      </View>
      <Text variant="overline" color={colors.textOnDarkMuted}>
        MOBILIDADE COLABORATIVA
      </Text>
      <Text variant="hero" color={colors.textOnDark} style={styles.title}>
        Carona UFRJ
      </Text>
      <Text variant="body" color={colors.textOnDarkMuted}>
        {subtitle ?? 'Conectando universitários, simplificando trajetos.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.navy,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    overflow: 'hidden',
  },
  title: { marginTop: spacing.sm, marginBottom: spacing.xs },
  route: { position: 'absolute', right: 28, top: 40, width: 90, height: 130 },
  startDot: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: colors.navy,
  },
  lineH: {
    position: 'absolute',
    left: 11,
    top: 5,
    width: 60,
    height: 2,
    backgroundColor: colors.primary,
  },
  lineV: {
    position: 'absolute',
    left: 70,
    top: 5,
    width: 2,
    height: 110,
    backgroundColor: colors.primary,
  },
  endDot: {
    position: 'absolute',
    left: 63,
    top: 112,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: '#9DB8F5',
  },
});
