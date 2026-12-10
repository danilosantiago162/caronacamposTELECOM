import { RIDE_DIRECTIONS, type RideDirection } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ActionSheet, Banner, Card, ChipSelect, SegmentedControl, Text } from '@/components/ui';
import { useCampuses } from '@/features/campuses/api';
import { useRidesRealtime, useSearchRides } from '@/features/rides/api';
import { RideCard } from '@/features/rides/components/ride-card';
import { RouteFilterCard } from '@/features/rides/components/route-filter-card';
import { formatDay } from '@/features/rides/format';
import { inTimeWindow, nextDays, timeWindows, type TimeWindow } from '@/features/rides/search';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const directionLabels: Record<RideDirection, string> = { ida: 'Ida', volta: 'Volta' };
const directionOptions = RIDE_DIRECTIONS.map((value) => ({ value, label: directionLabels[value] }));
const ALL = '__all__';

export default function FindRideScreen() {
  useRidesRealtime();
  const campuses = useCampuses();

  // Dias calculados uma vez por montagem (inicializador preguiçoso: sem Date na renderização).
  const [days] = useState(() => nextDays(new Date(), 7));
  const [direction, setDirection] = useState<RideDirection>('ida');
  const [chosenCampusId, setCampusId] = useState<string | null>(null);
  const [day, setDay] = useState(days[0]!.key);
  const [neighborhood, setNeighborhood] = useState<string | null>(null);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all');
  const [sheet, setSheet] = useState<'campus' | 'neighborhood' | null>(null);

  const campusId = chosenCampusId ?? campuses.data?.[0]?.id ?? null;
  const campus = campuses.data?.find((c) => c.id === campusId);
  const rides = useSearchRides({ direction, campusId, day });

  const neighborhoods = useMemo(
    () =>
      [...new Set((rides.data ?? []).map((r) => r.neighborhood))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [rides.data],
  );
  const visible = useMemo(
    () =>
      (rides.data ?? []).filter(
        (r) =>
          (!neighborhood || r.neighborhood === neighborhood) &&
          inTimeWindow(r.departure_at, timeWindow),
      ),
    [rides.data, neighborhood, timeWindow],
  );

  const dayOptions = days.map((d, i) => ({
    value: d.key,
    label: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : formatDay(d.date),
  }));

  return (
    <>
      <ScreenHeader title="Encontrar carona">
        <SegmentedControl options={directionOptions} value={direction} onChange={setDirection} />
      </ScreenHeader>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={rides.isRefetching} onRefresh={() => void rides.refetch()} />
        }
      >
        <RouteFilterCard
          direction={direction}
          neighborhood={neighborhood}
          campusName={campus?.short_name ?? '…'}
          onPressNeighborhood={() => setSheet('neighborhood')}
          onPressCampus={() => setSheet('campus')}
        />
        <ChipSelect label="Dia" options={dayOptions} value={day} onChange={setDay} />
        <ChipSelect
          label="Horário de saída"
          options={timeWindows}
          value={timeWindow}
          onChange={setTimeWindow}
        />

        {(rides.isPending || campuses.isPending) && <ActivityIndicator color={colors.primary} />}
        {rides.isError && <Banner tone="error" message={toUserMessage(rides.error)} />}

        {rides.isSuccess && (
          <Text variant="caption" color={colors.textMuted}>
            {visible.length === 1 ? '1 carona encontrada' : `${visible.length} caronas encontradas`}
          </Text>
        )}

        {visible.map((r) => (
          <RideCard
            key={r.id}
            departureAt={r.departure_at}
            priceCents={r.price_cents}
            originAddress={r.origin_address}
            destinationAddress={r.destination_address}
            seatsAvailable={r.seats_available}
            subtitle={r.driver?.full_name.split(' ')[0]}
            onPress={() => router.push({ pathname: '/rides/[id]', params: { id: r.id } })}
          />
        ))}

        {rides.isSuccess && visible.length === 0 && (
          <Card style={styles.empty}>
            <MaterialCommunityIcons name="car-clock" size={36} color={colors.textMuted} />
            <Text variant="heading">Nenhuma carona por aqui</Text>
            <Text color={colors.textMuted} style={styles.center}>
              Tente outro dia, horário ou bairro. A lista atualiza sozinha quando alguém publica.
            </Text>
          </Card>
        )}
        <View style={styles.bottomSpace} />
      </ScrollView>

      <ActionSheet
        visible={sheet === 'campus'}
        title="Campus"
        options={(campuses.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
        onSelect={(id) => {
          setCampusId(id);
          setNeighborhood(null);
        }}
        onClose={() => setSheet(null)}
      />
      <ActionSheet
        visible={sheet === 'neighborhood'}
        title="Bairro"
        options={[
          { value: ALL, label: 'Todos os bairros' },
          ...neighborhoods.map((n) => ({ value: n, label: n })),
        ]}
        onSelect={(n) => setNeighborhood(n === ALL ? null : n)}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  bottomSpace: { height: spacing.lg },
});
