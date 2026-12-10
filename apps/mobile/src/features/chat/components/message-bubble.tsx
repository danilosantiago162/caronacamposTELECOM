import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { formatTime } from '@/features/rides/format';
import { colors, radius, spacing } from '@/theme/tokens';
import type { Message } from '../api';

/** Balão de mensagem. Nas minhas: ✓ enviada, ✓✓ azul quando o outro leu. */
export function MessageBubble({
  message,
  mine,
  dayLabel,
}: {
  message: Message;
  mine: boolean;
  dayLabel: string | null;
}) {
  const read = !!message.read_at;
  return (
    <View>
      {!!dayLabel && (
        <View style={styles.day}>
          <Text variant="caption" color={colors.textMuted} style={styles.dayText}>
            {dayLabel}
          </Text>
        </View>
      )}
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <Text color={mine ? colors.textOnDark : colors.text}>{message.body}</Text>
        <View style={styles.meta}>
          <Text variant="caption" color={mine ? colors.textOnDarkMuted : colors.textMuted}>
            {formatTime(new Date(message.created_at))}
          </Text>
          {mine && (
            <MaterialCommunityIcons
              name={read ? 'check-all' : 'check'}
              size={16}
              color={read ? '#8FD3FF' : colors.textOnDarkMuted}
              accessibilityLabel={read ? 'Lida' : 'Enviada'}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  day: { alignItems: 'center', marginVertical: spacing.md },
  dayText: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    marginVertical: 2,
    gap: 2,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.navy, borderBottomRightRadius: radius.sm },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomLeftRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  meta: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 4 },
});
