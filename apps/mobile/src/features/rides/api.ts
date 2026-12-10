import type { PublishRideInput } from '@carona/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useUserId } from '@/features/auth/session';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';
import { dayRange, type RideSearch } from './search';

export const RIDE_LIST_SELECT =
  '*, campus:campuses(id, name, short_name), vehicle:vehicles(brand, model, color, plate), driver:profiles(id, full_name, avatar_path)';

export function useMyOfferedRides() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.myOfferedRides(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rides')
        .select(`${RIDE_LIST_SELECT}, requests:ride_requests(status)`)
        .eq('driver_id', userId)
        .order('departure_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export type OfferedRide = NonNullable<ReturnType<typeof useMyOfferedRides>['data']>[number];

export function usePublishRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PublishRideInput & { neighborhood: string }) => {
      const { data, error } = await supabase.rpc('publish_ride', {
        _vehicle_id: input.vehicleId,
        _direction: input.direction,
        _campus_id: input.campusId,
        _neighborhood: input.neighborhood,
        _origin_address: input.origin.address,
        _origin_lat: input.origin.lat,
        _origin_lng: input.origin.lng,
        _destination_address: input.destination.address,
        _destination_lat: input.destination.lat,
        _destination_lng: input.destination.lng,
        _departure_at: input.departureAt.toISOString(),
        _seats_total: input.seatsTotal,
        _price_cents: input.priceCents,
        _waypoints: input.waypoints,
        _route_polyline: input.routePolyline ?? undefined,
        _distance_km: input.distanceKm ?? undefined,
        _duration_min: input.durationMin ?? undefined,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.rides }),
  });
}

/**
 * Caronas abertas, com vaga, no futuro, para direção/campus/dia.
 * Bairro e faixa de horário são filtrados na tela (permite listar os bairros disponíveis).
 */
export function useSearchRides(search: Omit<RideSearch, 'neighborhood' | 'timeWindow'>) {
  const userId = useUserId();
  return useQuery({
    queryKey: [...queryKeys.rides, 'search', search.direction, search.campusId, search.day],
    enabled: !!search.campusId,
    queryFn: async () => {
      const { start, end } = dayRange(search.day);
      const from = new Date(Math.max(start.getTime(), Date.now()));
      const { data, error } = await supabase
        .from('rides')
        .select(RIDE_LIST_SELECT)
        .eq('status', 'aberta')
        .gt('seats_available', 0)
        .eq('direction', search.direction)
        .eq('campus_id', search.campusId as string)
        .neq('driver_id', userId)
        .gte('departure_at', from.toISOString())
        .lt('departure_at', end.toISOString())
        .order('departure_at')
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
}

export type SearchedRide = NonNullable<ReturnType<typeof useSearchRides>['data']>[number];

export function useRide(rideId: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.rides, 'detail', rideId],
    enabled: !!rideId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rides')
        .select(
          '*, campus:campuses(id, name, short_name), vehicle:vehicles(brand, model, color, plate), driver:profiles(id, full_name, avatar_path, course), waypoints:ride_waypoints(position, label, lat, lng)',
        )
        .eq('id', rideId as string)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...data, waypoints: [...data.waypoints].sort((a, b) => a.position - b.position) };
    },
  });
}

/** Mantém listas e detalhes de carona atualizados em tempo real (vagas, status). RLS vale no Realtime. */
export function useRidesRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`rides-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, () => {
        qc.invalidateQueries({ queryKey: queryKeys.rides });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);
}

/** Ciclo da carona pelo condutor: iniciar (até 1h antes da saída) e concluir. */
function useRideTransition(rpc: 'start_ride' | 'complete_ride') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rideId: string) => {
      const { error } = await supabase.rpc(rpc, { _ride_id: rideId });
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.rides });
      qc.invalidateQueries({ queryKey: queryKeys.requests });
      qc.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}
export const useStartRide = () => useRideTransition('start_ride');
export const useCompleteRide = () => useRideTransition('complete_ride');
