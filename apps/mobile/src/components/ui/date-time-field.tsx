import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { formatDateTime, formatFullDate } from '@/features/rides/format';
import { colors, radius, spacing } from '@/theme/tokens';
import { Text } from './text';

/**
 * Data + hora (ou só data, com mode="date").
 * No Android abre o seletor nativo em duas etapas (data, depois hora).
 */
export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate,
  error,
  mode = 'datetime',
}: {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  minimumDate?: Date;
  error?: string;
  mode?: 'datetime' | 'date';
}) {
  const openAndroid = () => {
    const base = value ?? new Date(Date.now() + 60 * 60 * 1000);
    DateTimePickerAndroid.open({
      value: base,
      mode: 'date',
      minimumDate,
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        if (mode === 'date') return onChange(date);
        DateTimePickerAndroid.open({
          value: base,
          mode: 'time',
          is24Hour: true,
          onChange: (event2, time) => {
            if (event2.type !== 'set' || !time) return;
            const combined = new Date(date);
            combined.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(combined);
          },
        });
      },
    });
  };

  return (
    <View style={styles.wrapper}>
      <Text variant="caption" color={colors.textMuted} style={styles.label}>
        {label}
      </Text>
      {Platform.OS === 'android' ? (
        <Pressable
          accessibilityRole="button"
          onPress={openAndroid}
          style={[styles.box, !!error && { borderColor: colors.danger }]}
        >
          <MaterialCommunityIcons
            name={mode === 'date' ? 'calendar' : 'calendar-clock'}
            size={20}
            color={colors.primary}
          />
          <Text color={value ? colors.text : colors.textMuted}>
            {value
              ? mode === 'date'
                ? formatFullDate(value)
                : formatDateTime(value)
              : mode === 'date'
                ? 'Escolher data'
                : 'Escolher data e horário'}
          </Text>
        </Pressable>
      ) : (
        <DateTimePicker
          value={value ?? new Date()}
          mode={mode}
          minimumDate={minimumDate}
          onChange={(_e, d) => d && onChange(d)}
        />
      )}
      {!!error && (
        <Text variant="caption" color={colors.danger}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { fontWeight: '600' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
});
