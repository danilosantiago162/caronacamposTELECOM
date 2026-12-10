import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';
import { colors, radius, spacing } from '@/theme/tokens';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const palette: Record<Variant, { bg: string; pressed: string; fg: string; border: string }> = {
  primary: {
    bg: colors.primary,
    pressed: colors.primaryPressed,
    fg: '#fff',
    border: colors.primary,
  },
  secondary: {
    bg: colors.surface,
    pressed: colors.primarySoft,
    fg: colors.primary,
    border: colors.border,
  },
  ghost: {
    bg: 'transparent',
    pressed: colors.primarySoft,
    fg: colors.primary,
    border: 'transparent',
  },
  danger: {
    bg: colors.surface,
    pressed: colors.dangerSoft,
    fg: colors.danger,
    border: colors.danger,
  },
};

export function Button({
  title,
  variant = 'primary',
  loading = false,
  disabled,
  ...props
}: Omit<PressableProps, 'children'> & { title: string; variant?: Variant; loading?: boolean }) {
  const p = palette[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: pressed ? p.pressed : p.bg, borderColor: p.border },
        isDisabled && styles.disabled,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <Text variant="bodyStrong" color={p.fg}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  disabled: { opacity: 0.55 },
});
