import { formatCents } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Banner, Button, Card, Text } from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import { RouteMap } from '@/features/maps/route-map';
import { Avatar } from '@/features/profile/components/avatar';
import { useRide, useRidesRealtime } from '@/features/rides/api';
import { formatDay, formatDuration, formatTime, rideStatusUi } from '@/features/rides/format';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function RideDetailScreen() {
  useRidesRealtime();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const ride = useRide(id);

  if (ride.isPending) return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  if (ride.isError || !ride.data) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Banner
          tone="error"
          message={
            ride.isError ? toUserMessage(ride.error) : 'Carona não encontrada ou indisponível.'
          }
        />
      </ScrollView>
    );
  }

  const r = ride.data;
  const date = new Date(r.departure_at);
  const status = rideStatusUi[r.status];
  const isDriver = r.driver_id === userId;
  const origin = { lat: r.origin_lat, lng: r.origin_lng };
  const destination = { lat: r.destination_lat, lng: r.destination_lng };
  const stops = [
    { label: r.origin_address, kind: 'Partida' as const },
    ...r.waypoints.map((w) => ({ label: w.label, kind: 'Passagem' as const })),
    { label: r.destination_address, kind: 'Chegada' as const },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <RouteMap
        origin={origin}
        destination={destination}
        waypoints={r.waypoints.map((w) => ({ lat: w.lat, lng: w.lng }))}
        polyline={r.route_polyline}
        height={240}
      />

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <View>
            <Text variant="caption" color={colors.textMuted}>
              {formatDay(date)} · {r.direction === 'ida' ? 'Ida' : 'Volta'} · {r.campus?.short_name}
            </Text>
            <Text variant="hero" color={colors.primary}>
              {formatTime(date)}
            </Text>
          </View>
          <View style={styles.priceBox}>
            <Text variant="title">{formatCents(r.price_cents)}</Text>
            <Text variant="caption" color={colors.textMuted}>
              por passageiro
            </Text>
          </View>
        </View>
        <View style={styles.badges}>
          <Badge label={status.label} tone={status.tone} />
          {r.status === 'aberta' && (
            <Badge
              label={`${r.seats_available} de ${r.seats_total} vagas livres`}
              tone={r.seats_available > 0 ? 'info' : 'warning'}
            />
          )}
          {r.distance_km != null && (
            <Badge
              tone="neutral"
              label={`${Number(r.distance_km).toFixed(1).replace('.', ',')} km${
                r.duration_min ? ` · ${formatDuration(r.duration_min)}` : ''
              }`}
            />
          )}
        </View>
        {r.status === 'cancelada' && !!r.cancel_reason && (
          <Banner tone="error" message={`Cancelada: ${r.cancel_reason}`} />
        )}
      </Card>

      <Card style={styles.card}>
        <Text variant="heading">Trajeto</Text>
        {stops.map((s, i) => (
          <View key={`${s.kind}-${i}`} style={styles.stop}>
            <View style={styles.stopRail}>
              <View
                style={[
                  styles.stopDot,
                  s.kind === 'Partida' && styles.dotStart,
                  s.kind === 'Chegada' && styles.dotEnd,
                ]}
              />
              {i < stops.length - 1 && <View style={styles.stopLine} />}
            </View>
            <View style={styles.stopText}>
              <Text variant="caption" color={colors.textMuted}>
                {s.kind}
              </Text>
              <Text>{s.label}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text variant="heading">Condutor</Text>
        <View style={styles.driver}>
          <Avatar name={r.driver?.full_name ?? '?'} path={r.driver?.avatar_path} size={52} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">{r.driver?.full_name}</Text>
            {!!r.driver?.course && (
              <Text variant="caption" color={colors.textMuted}>
                {r.driver.course}
              </Text>
            )}
          </View>
        </View>
        {r.vehicle && (
          <View style={styles.vehicle}>
            <MaterialCommunityIcons name="car-side" size={20} color={colors.primary} />
            <Text>
              {r.vehicle.brand} {r.vehicle.model} · {r.vehicle.color} · {r.vehicle.plate}
            </Text>
          </View>
        )}
      </Card>

      {isDriver ? (
        <Banner
          tone="info"
          message="Esta é a sua carona. A gestão das solicitações chega na próxima etapa."
        />
      ) : (
        r.status === 'aberta' && (
          <>
            <Button title="Solicitar vaga" disabled />
            <Text variant="caption" color={colors.textMuted} style={styles.center}>
              A solicitação de vaga com ponto de embarque chega na próxima etapa.
            </Text>
          </>
        )
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xxl },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  priceBox: { alignItems: 'flex-end' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stop: { flexDirection: 'row', gap: spacing.md },
  stopRail: { width: 14, alignItems: 'center' },
  stopDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 18,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.textMuted,
  },
  dotStart: { borderColor: colors.navy },
  dotEnd: { backgroundColor: colors.primary, borderColor: colors.primary },
  stopLine: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: 2 },
  stopText: { flex: 1, paddingVertical: spacing.xs, gap: 2 },
  driver: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
});
