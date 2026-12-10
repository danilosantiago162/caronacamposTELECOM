import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Banner, Button, Card, Text } from '@/components/ui';
import { useDriverStatus } from '@/features/documents/api';
import { useMyOfferedRides, type OfferedRide } from '@/features/rides/api';
import { useRequestsRealtime } from '@/features/requests/api';
import { RideCard } from '@/features/rides/components/ride-card';
import { useMyVehicles } from '@/features/vehicles/api';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

function offerSubtitle(r: OfferedRide) {
  const pending = r.requests.filter((q) => q.status === 'pendente').length;
  const occupied = `${r.seats_total - r.seats_available}/${r.seats_total} ocupadas`;
  return pending > 0 ? `${occupied} · ${pending} pendente${pending > 1 ? 's' : ''}` : occupied;
}

export default function OfferScreen() {
  useRequestsRealtime();
  const driver = useDriverStatus();
  const vehicles = useMyVehicles();
  const rides = useMyOfferedRides();

  // Caronas esquecidas são encerradas pelo job do banco (6h após a saída), então o status basta.
  const upcoming = rides.data?.filter((r) =>
    ['aberta', 'lotada', 'em_andamento'].includes(r.status),
  );
  const past = rides.data?.filter((r) => !upcoming?.includes(r));

  const canPublish = driver.data?.can_publish === true;
  const hasVehicle = (vehicles.data?.length ?? 0) > 0;

  return (
    <>
      <ScreenHeader title="Oferecer carona" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={rides.isRefetching}
            onRefresh={() => {
              void rides.refetch();
              void driver.refetch();
            }}
          />
        }
      >
        {driver.isPending && <ActivityIndicator color={colors.primary} />}

        {driver.data && !canPublish && (
          <Card style={styles.gap}>
            <Text variant="heading">Quer oferecer caronas?</Text>
            <Text color={colors.textMuted}>
              Envie RG, CNH e o comprovante de matrícula do semestre. Depois da aprovação pela
              administração, você já pode publicar.
            </Text>
            <Button title="Ver meus documentos" onPress={() => router.push('/documents')} />
          </Card>
        )}

        {canPublish && !hasVehicle && vehicles.isSuccess && (
          <Card style={styles.gap}>
            <Text variant="heading">Cadastre seu veículo</Text>
            <Text color={colors.textMuted}>
              Para publicar uma carona, informe o carro que vai usar.
            </Text>
            <Button title="Adicionar veículo" onPress={() => router.push('/vehicles/new')} />
          </Card>
        )}

        {canPublish && hasVehicle && (
          <Button title="Publicar nova carona" onPress={() => router.push('/rides/new')} />
        )}

        {rides.isError && <Banner tone="error" message={toUserMessage(rides.error)} />}

        {!!upcoming?.length && (
          <Text variant="overline" color={colors.textMuted} style={styles.section}>
            PRÓXIMAS
          </Text>
        )}
        {upcoming?.map((r) => (
          <RideCard
            key={r.id}
            showDay
            departureAt={r.departure_at}
            priceCents={r.price_cents}
            originAddress={r.origin_address}
            destinationAddress={r.destination_address}
            seatsAvailable={r.seats_available}
            status={r.status}
            onPress={() => router.push({ pathname: '/rides/[id]', params: { id: r.id } })}
            subtitle={offerSubtitle(r)}
          />
        ))}

        {!!past?.length && (
          <Text variant="overline" color={colors.textMuted} style={styles.section}>
            ANTERIORES
          </Text>
        )}
        {past?.map((r) => (
          <RideCard
            key={r.id}
            showDay
            departureAt={r.departure_at}
            priceCents={r.price_cents}
            originAddress={r.origin_address}
            destinationAddress={r.destination_address}
            seatsAvailable={r.seats_available}
            status={r.status}
            onPress={() => router.push({ pathname: '/rides/[id]', params: { id: r.id } })}
            subtitle={r.campus?.short_name}
          />
        ))}

        {rides.isSuccess && rides.data.length === 0 && canPublish && (
          <Text color={colors.textMuted} style={styles.center}>
            Você ainda não publicou nenhuma carona.
          </Text>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  gap: { gap: spacing.sm },
  section: { marginTop: spacing.sm },
  center: { textAlign: 'center' },
});
