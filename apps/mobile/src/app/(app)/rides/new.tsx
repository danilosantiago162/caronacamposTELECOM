import { MAX_SEATS, parseBRLToCents, publishRideSchema, type RideDirection } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  Banner,
  Button,
  Card,
  ChipSelect,
  DateTimeField,
  SegmentedControl,
  Stepper,
  Text,
  TextField,
} from '@/components/ui';
import { useCampuses } from '@/features/campuses/api';
import { useDriverStatus } from '@/features/documents/api';
import { mapsApi, type ResolvedPlace } from '@/features/maps/api';
import { PlaceSearchField } from '@/features/maps/place-search-field';
import { RouteMap } from '@/features/maps/route-map';
import { usePublishRide } from '@/features/rides/api';
import { formatDuration } from '@/features/rides/format';
import { useMyVehicles } from '@/features/vehicles/api';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const MAX_WAYPOINTS = 8;
const directionOptions = [
  { value: 'ida', label: 'Ida (para o campus)' },
  { value: 'volta', label: 'Volta (do campus)' },
] as const;

type Errors = Partial<Record<string, string>>;

export default function PublishRideScreen() {
  const driver = useDriverStatus();
  const campuses = useCampuses();
  const vehicles = useMyVehicles();
  const publish = usePublishRide();

  const [direction, setDirection] = useState<RideDirection>('ida');
  const [chosenCampusId, setCampusId] = useState<string | null>(null);
  // Ponto específico no campus escolhido pelo condutor (vale só para aquele campus).
  const [customCampusPlace, setCustomCampusPlace] = useState<{
    campusId: string;
    place: ResolvedPlace;
  } | null>(null);
  const [otherPlace, setOtherPlace] = useState<ResolvedPlace | null>(null);
  const [neighborhood, setNeighborhood] = useState('');
  const [waypoints, setWaypoints] = useState<ResolvedPlace[]>([]);
  const [addingWaypoint, setAddingWaypoint] = useState(false);
  const [departure, setDeparture] = useState<Date | null>(null);
  const [seats, setSeats] = useState(3);
  const [price, setPrice] = useState('');
  const [chosenVehicleId, setVehicleId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  // Padrões derivados (sem efeitos): primeiro campus e primeiro veículo.
  const campusId = chosenCampusId ?? campuses.data?.[0]?.id ?? null;
  const vehicleId = chosenVehicleId ?? vehicles.data?.[0]?.id ?? null;
  const campus = campuses.data?.find((c) => c.id === campusId) ?? null;

  // Sem ponto específico, usa o endereço do próprio campus.
  const campusPlace = useMemo<ResolvedPlace | null>(() => {
    if (customCampusPlace && customCampusPlace.campusId === campusId)
      return customCampusPlace.place;
    return campus
      ? {
          address: campus.address,
          name: campus.name,
          lat: campus.lat,
          lng: campus.lng,
          neighborhood: null,
        }
      : null;
  }, [customCampusPlace, campusId, campus]);

  const origin = direction === 'ida' ? otherPlace : campusPlace;
  const destination = direction === 'ida' ? campusPlace : otherPlace;

  const routeQuery = useQuery({
    queryKey: [
      'route',
      origin?.lat,
      origin?.lng,
      destination?.lat,
      destination?.lng,
      waypoints.map((w) => `${w.lat},${w.lng}`).join('|'),
    ],
    enabled: !!origin && !!destination,
    staleTime: Infinity,
    retry: false,
    queryFn: () => mapsApi.route(origin!, destination!, waypoints),
  });

  const otherSideLabel = direction === 'ida' ? 'Ponto de partida' : 'Destino';
  const campusSideLabel =
    direction === 'ida'
      ? 'Chegada no campus (prédio/portaria)'
      : 'Saída do campus (prédio/portaria)';

  const near = useMemo(() => (campus ? { lat: campus.lat, lng: campus.lng } : undefined), [campus]);

  const chooseOther = (place: ResolvedPlace | null) => {
    setOtherPlace(place);
    if (place?.neighborhood) setNeighborhood(place.neighborhood);
    setErrors((e) => ({ ...e, other: undefined, neighborhood: undefined }));
  };

  const submit = () => {
    const next: Errors = {};
    if (!otherPlace) next.other = `Informe o ${otherSideLabel.toLowerCase()}`;
    if (neighborhood.trim().length < 2) next.neighborhood = 'Informe o bairro';
    const priceCents = parseBRLToCents(price);
    if (priceCents === null) next.price = 'Informe o valor (pode ser 0)';

    const parsed = publishRideSchema.safeParse({
      vehicleId,
      direction,
      campusId,
      origin,
      destination,
      waypoints: waypoints.map((w) => ({ label: w.name ?? w.address, lat: w.lat, lng: w.lng })),
      routePolyline: routeQuery.data?.polyline ?? null,
      distanceKm: routeQuery.data?.distanceKm ?? null,
      durationMin: routeQuery.data?.durationMin ?? null,
      departureAt: departure,
      seatsTotal: seats,
      priceCents: priceCents ?? 0,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        const field = key === 'origin' || key === 'destination' ? 'other' : key;
        next[field] ??=
          key === 'departureAt' && !departure ? 'Escolha data e horário' : issue.message;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !parsed.success) return;

    publish.mutate(
      { ...parsed.data, neighborhood: neighborhood.trim() },
      { onSuccess: () => router.back() },
    );
  };

  if (driver.isPending || campuses.isPending || vehicles.isPending) {
    return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  }
  if (!driver.data?.can_publish) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Banner
          tone="warning"
          message="Seus documentos de condutor ainda não estão todos aprovados."
        />
        <Button title="Ver documentos" onPress={() => router.replace('/documents')} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SegmentedControl options={directionOptions} value={direction} onChange={setDirection} />

        <Card style={styles.card}>
          <ChipSelect
            label="Campus"
            options={(campuses.data ?? []).map((c) => ({ value: c.id, label: c.short_name }))}
            value={campusId}
            onChange={setCampusId}
          />
          <PlaceSearchField
            label={otherSideLabel}
            placeholder="Ex.: Praça Saens Peña"
            value={otherPlace}
            onSelect={chooseOther}
            near={near}
            error={errors.other}
          />
          <TextField
            label="Bairro"
            placeholder="Ex.: Tijuca"
            value={neighborhood}
            onChangeText={(t) => {
              setNeighborhood(t);
              setErrors((e) => ({ ...e, neighborhood: undefined }));
            }}
            error={errors.neighborhood}
          />
          <PlaceSearchField
            label={campusSideLabel}
            placeholder="Ex.: Centro de Tecnologia"
            value={campusPlace}
            onSelect={(p) => p && campusId && setCustomCampusPlace({ campusId, place: p })}
            near={near}
          />
        </Card>

        <Card style={styles.card}>
          <Text variant="heading">Trajeto</Text>
          <Text variant="caption" color={colors.textMuted}>
            Adicione as ruas ou pontos principais por onde você passa, na ordem. Ajuda os
            passageiros a escolher onde embarcar.
          </Text>
          {waypoints.map((w, i) => (
            <View key={`${w.lat},${w.lng},${i}`} style={styles.waypoint}>
              <Text variant="bodyStrong" color={colors.primary}>
                {i + 1}
              </Text>
              <Text style={styles.flex} numberOfLines={1}>
                {w.name ?? w.address}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remover ${w.name ?? w.address}`}
                hitSlop={8}
                onPress={() => setWaypoints((list) => list.filter((_, idx) => idx !== i))}
              >
                <MaterialCommunityIcons name="close-circle" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
          {addingWaypoint ? (
            <PlaceSearchField
              label={`Ponto de passagem ${waypoints.length + 1}`}
              placeholder="Ex.: Rua Conde de Bonfim"
              value={null}
              near={near}
              onSelect={(p) => {
                if (p) setWaypoints((list) => [...list, p]);
                setAddingWaypoint(false);
              }}
            />
          ) : (
            waypoints.length < MAX_WAYPOINTS && (
              <Button
                variant="secondary"
                title="Adicionar ponto de passagem"
                onPress={() => setAddingWaypoint(true)}
              />
            )
          )}

          <RouteMap
            origin={origin}
            destination={destination}
            waypoints={waypoints}
            polyline={routeQuery.data?.polyline}
          />
          {routeQuery.isFetching && <ActivityIndicator color={colors.primary} />}
          {routeQuery.data && (
            <Text variant="caption" color={colors.textMuted}>
              {routeQuery.data.distanceKm.toFixed(1).replace('.', ',')} km ·{' '}
              {formatDuration(routeQuery.data.durationMin)} sem trânsito
            </Text>
          )}
          {routeQuery.isError && (
            <Banner
              tone="warning"
              message={`${toUserMessage(routeQuery.error)}. Você ainda pode publicar sem a rota desenhada.`}
            />
          )}
        </Card>

        <Card style={styles.card}>
          <DateTimeField
            label="Data e horário de saída"
            value={departure}
            minimumDate={new Date()}
            onChange={(d) => {
              setDeparture(d);
              setErrors((e) => ({ ...e, departureAt: undefined }));
            }}
            error={errors.departureAt}
          />
          <Stepper label="Vagas" value={seats} min={1} max={MAX_SEATS} onChange={setSeats} />
          <TextField
            label="Valor por passageiro (R$)"
            placeholder="Ex.: 6,00"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={(t) => {
              setPrice(t);
              setErrors((e) => ({ ...e, price: undefined, priceCents: undefined }));
            }}
            error={errors.price ?? errors.priceCents}
          />
          <ChipSelect
            label="Veículo"
            options={(vehicles.data ?? []).map((v) => ({
              value: v.id,
              label: `${v.model} · ${v.plate}`,
            }))}
            value={vehicleId}
            onChange={setVehicleId}
            error={errors.vehicleId}
          />
        </Card>

        {publish.isError && <Banner tone="error" message={toUserMessage(publish.error)} />}
        <Button title="Publicar carona" loading={publish.isPending} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: spacing.xxl },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: { gap: spacing.md },
  waypoint: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
