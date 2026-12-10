import { formatCents, type RideStatus } from '@carona/shared';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Card, Text } from '@/components/ui';
import { colors, spacing } from '@/theme/tokens';
import { formatDay, formatTime, rideStatusUi, shortPlace } from '../format';

/** Card de carona como no mockup: horário grande, valor à direita, trajeto e vagas. */
export function RideCard({
  departureAt,
  priceCents,
  originAddress,
  destinationAddress,
  seatsAvailable,
  subtitle,
  status,
  showDay = false,
  onPress,
  footer,
}: {
  departureAt: string;
  priceCents: number;
  originAddress: string;
  destinationAddress: string;
  seatsAvailable: number;
  subtitle?: string;
  status?: RideStatus;
  showDay?: boolean;
  onPress?: () => void;
  footer?: ReactNode;
}) {
  const date = new Date(departureAt);
  const statusUi = status ? rideStatusUi[status] : null;
  const showSeats = !status || status === 'aberta';
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={!onPress}>
      {({ pressed }) => (
        <Card style={[styles.card, pressed && { borderColor: colors.primary }]}>
          <View style={styles.top}>
            <View>
              {showDay && (
                <Text variant="caption" color={colors.textMuted}>
                  {formatDay(date)}
                </Text>
              )}
              <Text variant="title" color={colors.primary}>
                {formatTime(date)}
              </Text>
            </View>
            <Text variant="heading">{formatCents(priceCents)}</Text>
          </View>
          <Text variant="body" numberOfLines={1}>
            {shortPlace(originAddress)} → {shortPlace(destinationAddress)}
          </Text>
          <View style={styles.bottom}>
            <Text variant="caption" color={colors.textMuted} style={styles.flex} numberOfLines={1}>
              {subtitle}
            </Text>
            {statusUi && !showSeats ? (
              <Badge label={statusUi.label} tone={statusUi.tone} />
            ) : (
              <Badge
                label={`${seatsAvailable} vaga${seatsAvailable === 1 ? '' : 's'}`}
                tone={seatsAvailable > 0 ? 'info' : 'warning'}
              />
            )}
          </View>
          {footer}
        </Card>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 },
});
