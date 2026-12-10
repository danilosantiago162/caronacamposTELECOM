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

/** Mapa com partida, pontos de passagem, chegada e a rota calculada. */
export function RouteMap({
  origin,
  destination,
  waypoints = [],
  polyline,
  extraMarkers = [],
  height = 220,
}: {
  origin?: LatLng | null;
  destination?: LatLng | null;
  waypoints?: LatLng[];
  polyline?: string | null;
  extraMarkers?: (LatLng & { title: string })[];
  height?: number;
}) {
  const map = useRef<MapView>(null);
  const path = useMemo(() => (polyline ? decodePolyline(polyline) : []), [polyline]);

  const points = useMemo(() => {
    const pins = [origin, ...waypoints, destination, ...extraMarkers].filter(
      (p): p is LatLng => !!p,
    );
    return [...pins.map((p) => ({ latitude: p.lat, longitude: p.lng })), ...path];
  }, [origin, destination, waypoints, extraMarkers, path]);

  useEffect(() => {
    if (points.length === 0) return;
    const t = setTimeout(() => {
      map.current?.fitToCoordinates(points, {
        edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
        animated: true,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [points]);

  return (
    <View style={[styles.wrapper, { height }]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={RIO_REGION}
        toolbarEnabled={false}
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
            key={`x${i}`}
            coordinate={{ latitude: m.lat, longitude: m.lng }}
            title={m.title}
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
