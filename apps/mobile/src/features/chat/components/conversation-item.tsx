import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Text } from '@/components/ui';
import { Avatar } from '@/features/profile/components/avatar';
import { requestStatusUi } from '@/features/requests/format';
import { formatDateTime, shortPlace } from '@/features/rides/format';
import { colors, radius, spacing } from '@/theme/tokens';
import type { Conversation } from '../api';
import { formatConversationTime } from '../format';

/** Linha da lista de conversas: outro participante, carona, prévia e não lidas. */
export function ConversationItem({
  conversation: c,
  userId,
  onPress,
}: {
  conversation: Conversation;
  userId: string;
  onPress: () => void;
}) {
  const unread = c.unread_count > 0;
  const preview = c.last_body
    ? `${c.last_sender_id === userId ? 'Você: ' : ''}${c.last_body}`
    : 'Nenhuma mensagem ainda';
  const status = requestStatusUi[c.request_status];
  const role = c.i_am_driver ? 'Passageiro' : 'Condutor';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Conversa com ${c.other_name}${unread ? `, ${c.unread_count} não lidas` : ''}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.primarySoft }]}
    >
      <Avatar name={c.other_name} path={c.other_avatar_path} size={48} />
      <View style={styles.body}>
        <View style={styles.line}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {c.other_name}
          </Text>
          {!!c.last_at && (
            <Text variant="caption" color={unread ? colors.primary : colors.textMuted}>
              {formatConversationTime(c.last_at)}
            </Text>
          )}
        </View>
        <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
          {role} · {formatDateTime(new Date(c.departure_at))} · {shortPlace(c.origin_address)} →{' '}
          {shortPlace(c.destination_address)}
        </Text>
        <View style={styles.line}>
          <Text
            numberOfLines={1}
            style={styles.flex}
            color={unread ? colors.text : colors.textMuted}
            variant={unread ? 'bodyStrong' : 'body'}
          >
            {preview}
          </Text>
          {unread ? (
            <View style={styles.unread}>
              <Text variant="caption" color="#fff" style={styles.unreadText}>
                {c.unread_count > 99 ? '99+' : c.unread_count}
              </Text>
            </View>
          ) : (
            !c.can_send && <Badge label={status.label} tone={status.tone} />
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  body: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  unread: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { fontWeight: '700' },
});
