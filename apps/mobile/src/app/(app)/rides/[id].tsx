import { formatCents } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Banner, Button, Card, ReasonDialog, Text } from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import { RouteMap } from '@/features/maps/route-map';
import { Avatar } from '@/features/profile/components/avatar';
import {
  useCancelRide,
  useDriverInbox,
  useMyRequestForRide,
  useRequestsRealtime,
} from '@/features/requests/api';
import { DriverInbox } from '@/features/requests/components/driver-inbox';
import { MyRequestCard } from '@/features/requests/components/my-request-card';
import { useRide, useRidesRealtime } from '@/features/rides/api';
import { RideLifecycleCard } from '@/features/rides/components/ride-lifecycle-card';
import { formatDay, formatDuration, formatTime, rideStatusUi } from '@/features/rides/format';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function RideDetailScreen() {
  useRidesRealtime();
  useRequestsRealtime();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const ride = useRide(id);
  const isDriver = !!ride.data && ride.data.driver_id === userId;
  const inbox = useDriverInbox(id, isDriver);
  const myRequest = useMyRequestForRide(ride.data && !isDriver ? id : undefined);
  const cancelRide = useCancelRide();
  const [cancellingRide, setCancellingRide] = useState(false);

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
  const origin = { lat: r.origin_lat, lng: r.origin_lng };
  const req = myRequest.data;
  const hasActiveRequest = req?.status === 'pendente' || req?.status === 'aceita';
  // Condutor vê no mapa os embarques pendentes e confirmados.
  const pickups = (inbox.data ?? [])
    .filter((x) => x.status === 'pendente' || x.status === 'aceita')
    .map((x) => ({
      lat: x.pickup_lat,
      lng: x.pickup_lng,
      title: x.passenger_name.split(' ')[0] ?? 'Passageiro',
      description: x.pickup_address,
    }));
  const destination = { lat: r.destination_lat, lng: r.destination_lng };
  const stops = [
    { label: r.origin_address, kind: 'Partida' as const },
    ...r.waypoints.map((w) => ({ label: w.label, kind: 'Passagem' as const })),
    { label: r.destination_address, kind: 'Chegada' as const },
  ];

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={ride.isRefetching}
          onRefresh={() => {
            void ride.refetch();
            void inbox.refetch();
            void myRequest.refetch();
          }}
        />
      }
    >
      <RouteMap
        origin={origin}
        destination={destination}
        waypoints={r.waypoints.map((w) => ({ lat: w.lat, lng: w.lng }))}
        polyline={r.route_polyline}
        extraMarkers={pickups}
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

      {isDriver && inbox.data && (
        <RideLifecycleCard
          ride={r}
          acceptedCount={
            inbox.data.filter((x) => x.status === 'aceita' || x.status === 'concluida').length
          }
          pendingCount={inbox.data.filter((x) => x.status === 'pendente').length}
        />
      )}

      {isDriver && (
        <>
          <Text variant="heading">{r.status === 'concluida' ? 'Passageiros' : 'Solicitações'}</Text>
          {inbox.isPending && <ActivityIndicator color={colors.primary} />}
          {inbox.isError && <Banner tone="error" message={toUserMessage(inbox.error)} />}
          {inbox.data && (
            <DriverInbox
              requests={inbox.data}
              canManage={r.status === 'aberta' || r.status === 'lotada'}
            />
          )}
          {(r.status === 'aberta' || r.status === 'lotada') && (
            <Button
              variant="danger"
              title="Cancelar carona"
              onPress={() => setCancellingRide(true)}
            />
          )}
          <ReasonDialog
            visible={cancellingRide}
            title="Cancelar carona?"
            description="Todos os passageiros com solicitação ativa serão avisados com o motivo."
            suggestions={['Imprevisto', 'Carro com problema', 'Mudança de horário']}
            confirmLabel="Cancelar carona"
            loading={cancelRide.isPending}
            error={cancelRide.isError ? toUserMessage(cancelRide.error) : null}
            onConfirm={(reason) =>
              cancelRide.mutate(
                { rideId: r.id, reason },
                { onSuccess: () => setCancellingRide(false) },
              )
            }
            onClose={() => {
              cancelRide.reset();
              setCancellingRide(false);
            }}
          />
        </>
      )}

      {!isDriver && req && <MyRequestCard request={req} rideStatus={r.status} />}

      {!isDriver && !hasActiveRequest && r.status === 'aberta' && r.seats_available > 0 && (
        <Button
          title={req ? 'Solicitar vaga novamente' : 'Solicitar vaga'}
          onPress={() => router.push({ pathname: '/rides/[id]/request', params: { id: r.id } })}
        />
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
