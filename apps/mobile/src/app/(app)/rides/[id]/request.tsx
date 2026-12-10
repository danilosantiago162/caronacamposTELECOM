import { formatCents } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Banner, Button, Card, Text } from '@/components/ui';
import { useDriverStatus } from '@/features/documents/api';
import { mapsApi, type LatLng } from '@/features/maps/api';
import { PlaceSearchField } from '@/features/maps/place-search-field';
import { RouteMap } from '@/features/maps/route-map';
import { useRequestSeat } from '@/features/requests/api';
import { useRide } from '@/features/rides/api';
import { formatDateTime, shortPlace } from '@/features/rides/format';
import { toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme/tokens';

type Pickup = LatLng & { address: string; name?: string | null };

export default function RequestSeatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ride = useRide(id);
  const driverStatus = useDriverStatus();
  const requestSeat = useRequestSeat();
  const [pickup, setPickup] = useState<Pickup | null>(null);
  const [resolving, setResolving] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  if (ride.isPending) return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  if (!ride.data) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Banner
          tone="error"
          message={ride.isError ? toUserMessage(ride.error) : 'Carona não encontrada.'}
        />
      </ScrollView>
    );
  }
  const r = ride.data;
  const rg = driverStatus.data?.documents.rg;
  const rgMissing = driverStatus.isSuccess && (!rg || rg.status === 'rejeitado');

  const shortcuts: Pickup[] = [
    {
      address: r.origin_address,
      name: `Partida: ${shortPlace(r.origin_address)}`,
      lat: r.origin_lat,
      lng: r.origin_lng,
    },
    ...r.waypoints.map((w) => ({
      address: w.label,
      name: `Passagem: ${w.label}`,
      lat: w.lat,
      lng: w.lng,
    })),
  ];

  const pickOnMap = async (point: LatLng) => {
    setMapError(null);
    setResolving(true);
    setPickup({ ...point, address: 'Buscando endereço…' });
    try {
      const res = await mapsApi.reverseGeocode(point);
      setPickup({
        ...point,
        address: res.address ?? `Ponto no mapa (${point.lat.toFixed(5)}, ${point.lng.toFixed(5)})`,
      });
    } catch (err) {
      setMapError(toUserMessage(err));
      setPickup(null);
    } finally {
      setResolving(false);
    }
  };

  const submit = () => {
    if (!pickup || resolving) return;
    requestSeat.mutate(
      { rideId: r.id, pickup: { address: pickup.address, lat: pickup.lat, lng: pickup.lng } },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text variant="caption" color={colors.textMuted}>
          {formatDateTime(new Date(r.departure_at))} · {formatCents(r.price_cents)}
        </Text>
        <Text variant="heading">
          {shortPlace(r.origin_address)} → {shortPlace(r.destination_address)}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          Condutor: {r.driver?.full_name}
        </Text>
      </Card>

      {rgMissing && (
        <Card style={styles.card}>
          <Banner tone="warning" message="Envie seu RG antes de solicitar uma vaga." />
          <Button variant="secondary" title="Enviar RG" onPress={() => router.push('/documents')} />
        </Card>
      )}

      <Card style={styles.card}>
        <Text variant="heading">Onde você vai embarcar?</Text>
        <Text variant="caption" color={colors.textMuted}>
          Escolha um ponto do trajeto, toque no mapa ou busque um endereço.
        </Text>
        <View style={styles.shortcuts}>
          {shortcuts.map((s) => {
            const selected = pickup?.lat === s.lat && pickup?.lng === s.lng;
            return (
              <Pressable
                key={`${s.lat},${s.lng}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setPickup(s)}
                style={[styles.shortcut, selected && styles.shortcutSelected]}
              >
                <MaterialCommunityIcons
                  name="map-marker"
                  size={16}
                  color={selected ? '#fff' : colors.primary}
                />
                <Text variant="caption" color={selected ? '#fff' : colors.text} numberOfLines={1}>
                  {s.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <RouteMap
          origin={{ lat: r.origin_lat, lng: r.origin_lng }}
          destination={{ lat: r.destination_lat, lng: r.destination_lng }}
          waypoints={r.waypoints.map((w) => ({ lat: w.lat, lng: w.lng }))}
          polyline={r.route_polyline}
          extraMarkers={pickup ? [{ ...pickup, title: 'Seu embarque' }] : []}
          onMapPress={pickOnMap}
          height={280}
        />
        {mapError && <Banner tone="error" message={mapError} />}

        <PlaceSearchField
          label="Ou busque o endereço"
          placeholder="Ex.: Rua Uruguai, 200"
          value={null}
          near={{ lat: r.origin_lat, lng: r.origin_lng }}
          onSelect={(p) => p && setPickup(p)}
        />
      </Card>

      {pickup && (
        <Card style={[styles.card, styles.selectedCard]}>
          <Text variant="caption" color={colors.textMuted}>
            Ponto de embarque
          </Text>
          <View style={styles.row}>
            <MaterialCommunityIcons name="map-marker-account" size={20} color={colors.success} />
            <Text variant="bodyStrong" style={styles.flex}>
              {pickup.address}
            </Text>
            {resolving && <ActivityIndicator size="small" color={colors.primary} />}
          </View>
        </Card>
      )}

      {requestSeat.isError && <Banner tone="error" message={toUserMessage(requestSeat.error)} />}
      <Button
        title="Solicitar vaga"
        disabled={!pickup || resolving || rgMissing}
        loading={requestSeat.isPending}
        onPress={submit}
      />
      <Text variant="caption" color={colors.textMuted} style={styles.center}>
        O pagamento é combinado direto com o condutor (ex.: Pix).
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xxl },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.sm },
  selectedCard: { borderColor: colors.success },
  shortcuts: { gap: spacing.sm },
  shortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  shortcutSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
});
