import { decodePolyline } from '@carona/shared';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { colors, radius } from '@/theme/tokens';
import type { LatLng } from './api';

const RIO_REGION = {
  latitude: -22.9,
  longitude: -43.25,
  latitudeDelta: 0.25,
  longitudeDelta: 0.25,
};

export type MapPin = LatLng & { title: string; description?: string };

/**
 * Mapa com partida, pontos de passagem, chegada e a rota calculada.
 * `extraMarkers` (ex.: pontos de embarque) não alteram o enquadramento,
 * para o mapa não "pular" quando o usuário toca para escolher um ponto.
 */
export function RouteMap({
  origin,
  destination,
  waypoints = [],
  polyline,
  extraMarkers = [],
  onMapPress,
  height = 220,
}: {
  origin?: LatLng | null;
  destination?: LatLng | null;
  waypoints?: LatLng[];
  polyline?: string | null;
  extraMarkers?: MapPin[];
  onMapPress?: (point: LatLng) => void;
  height?: number;
}) {
  const map = useRef<MapView>(null);
  const path = useMemo(() => (polyline ? decodePolyline(polyline) : []), [polyline]);

  const routePoints = useMemo(() => {
    const pins = [origin, ...waypoints, destination].filter((p): p is LatLng => !!p);
    return [...pins.map((p) => ({ latitude: p.lat, longitude: p.lng })), ...path];
  }, [origin, destination, waypoints, path]);

  useEffect(() => {
    if (routePoints.length === 0) return;
    const t = setTimeout(() => {
      map.current?.fitToCoordinates(routePoints, {
        edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
        animated: true,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [routePoints]);

  return (
    <View style={[styles.wrapper, { height }]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={RIO_REGION}
        toolbarEnabled={false}
        onPress={(e) => {
          if (!onMapPress || e.nativeEvent.action === 'marker-press') return;
          const { latitude, longitude } = e.nativeEvent.coordinate;
          onMapPress({ lat: latitude, lng: longitude });
        }}
      >
        {path.length > 1 && (
          <Polyline coordinates={path} strokeColor={colors.primary} strokeWidth={4} />
        )}
        {origin && (
          <Marker
            coordinate={{ latitude: origin.lat, longitude: origin.lng }}
            title="Partida"
            pinColor="navy"
          />
        )}
        {waypoints.map((w, i) => (
          <Marker
            key={`${w.lat},${w.lng},${i}`}
            coordinate={{ latitude: w.lat, longitude: w.lng }}
            title={`Passagem ${i + 1}`}
            pinColor="wheat"
          />
        ))}
        {destination && (
          <Marker
            coordinate={{ latitude: destination.lat, longitude: destination.lng }}
            title="Chegada"
            pinColor="blue"
          />
        )}
        {extraMarkers.map((m, i) => (
          <Marker
            key={`x${i}-${m.lat},${m.lng}`}
            coordinate={{ latitude: m.lat, longitude: m.lng }}
            title={m.title}
            description={m.description}
            pinColor="green"
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.border },
});
