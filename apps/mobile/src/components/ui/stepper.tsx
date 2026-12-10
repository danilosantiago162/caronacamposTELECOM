import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme/tokens';
import { Text } from './text';

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const button = (delta: number, icon: 'minus' | 'plus', disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={delta < 0 ? `Diminuir ${label}` : `Aumentar ${label}`}
      disabled={disabled}
      onPress={() => onChange(value + delta)}
      style={[styles.button, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={styles.wrapper}>
      <Text variant="caption" color={colors.textMuted} style={styles.label}>
        {label}
      </Text>
      <View style={styles.row}>
        {button(-1, 'minus', value <= min)}
        <Text variant="title" style={styles.value} accessibilityLiveRegion="polite">
          {value}
        </Text>
        {button(1, 'plus', value >= max)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  value: { minWidth: 28, textAlign: 'center' },
});
