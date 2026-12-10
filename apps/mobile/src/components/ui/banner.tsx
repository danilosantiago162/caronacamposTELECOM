import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme/tokens';
import { Text } from './text';

const tones = {
  error: { bg: colors.dangerSoft, fg: colors.danger },
  info: { bg: colors.primarySoft, fg: colors.primary },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
};

export function Banner({ tone = 'info', message }: { tone?: keyof typeof tones; message: string }) {
  const t = tones[tone];
  return (
    <View style={[styles.box, { backgroundColor: t.bg }]} accessibilityRole="alert">
      <Text variant="caption" color={t.fg} style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, padding: spacing.md },
  text: { fontWeight: '600' },
});
