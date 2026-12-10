import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Badge, Banner, Button, Card, Text } from '@/components/ui';
import { useMyRequests, useRequestsRealtime, type MyRequest } from '@/features/requests/api';
import { requestStatusUi } from '@/features/requests/format';
import { RideCard } from '@/features/rides/components/ride-card';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function TripsScreen() {
  useRequestsRealtime();
  const requests = useMyRequests();

  const active = requests.data?.filter((r) => r.status === 'pendente' || r.status === 'aceita');
  const history = requests.data?.filter((r) => !active?.includes(r));

  return (
    <>
      <ScreenHeader title="Minhas viagens" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={requests.isRefetching}
            onRefresh={() => void requests.refetch()}
          />
        }
      >
        {requests.isPending && <ActivityIndicator color={colors.primary} />}
        {requests.isError && <Banner tone="error" message={toUserMessage(requests.error)} />}

        {requests.isSuccess && requests.data.length === 0 && (
          <Card style={styles.empty}>
            <MaterialCommunityIcons name="seat-passenger" size={36} color={colors.textMuted} />
            <Text variant="heading">Nenhuma viagem ainda</Text>
            <Text color={colors.textMuted} style={styles.center}>
              Encontre uma carona e solicite sua vaga.
            </Text>
            <Button title="Encontrar carona" onPress={() => router.navigate('/')} />
          </Card>
        )}

        {!!active?.length && (
          <Text variant="overline" color={colors.textMuted}>
            ATIVAS
          </Text>
        )}
        {active?.map((r) => (
          <TripCard key={r.id} request={r} />
        ))}

        {!!history?.length && (
          <Text variant="overline" color={colors.textMuted} style={styles.section}>
            HISTÓRICO
          </Text>
        )}
        {history?.map((r) => (
          <TripCard key={r.id} request={r} />
        ))}
      </ScrollView>
    </>
  );
}

function TripCard({ request }: { request: MyRequest }) {
  const ride = request.ride;
  if (!ride) return null;
  const status = requestStatusUi[request.status];
  const reason =
    request.status === 'recusada'
      ? `Recusada: ${request.reject_reason ?? ''}`
      : request.status === 'cancelada'
        ? (request.cancel_reason ?? null)
        : null;
  return (
    <RideCard
      showDay
      departureAt={ride.departure_at}
      priceCents={request.price_cents}
      originAddress={ride.origin_address}
      destinationAddress={ride.destination_address}
      seatsAvailable={ride.seats_available}
      status={ride.status}
      subtitle={`${ride.driver?.full_name ?? ''} · ${ride.campus?.short_name ?? ''}`}
      onPress={() => router.push({ pathname: '/rides/[id]', params: { id: ride.id } })}
      footer={
        <>
          <Badge label={status.label} tone={status.tone} />
          {!!reason && (
            <Text variant="caption" color={colors.textMuted}>
              {reason}
            </Text>
          )}
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  section: { marginTop: spacing.sm },
});
