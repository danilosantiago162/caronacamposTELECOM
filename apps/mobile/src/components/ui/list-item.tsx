import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from '@/theme/tokens';
import { Text } from './text';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function ListItem({
  icon,
  title,
  subtitle,
  right,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.primarySoft }]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={colors.primary} />
      <View style={styles.texts}>
        <Text variant="bodyStrong">{title}</Text>
        {!!subtitle && (
          <Text variant="caption" color={colors.textMuted}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
      <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  texts: { flex: 1, gap: 2 },
});
