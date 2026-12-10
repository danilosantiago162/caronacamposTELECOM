import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useUserId } from '@/features/auth/session';
import type { LatLng } from '@/features/maps/api';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';

const MY_REQUEST_SELECT =
  '*, ride:rides(id, departure_at, origin_address, destination_address, price_cents, status, direction, seats_available, cancel_reason, driver_id, campus:campuses(short_name), driver:profiles(full_name, avatar_path))';

export function useMyRequests() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.myRequests(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ride_requests')
        .select(MY_REQUEST_SELECT)
        .eq('passenger_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}
export type MyRequest = NonNullable<ReturnType<typeof useMyRequests>['data']>[number];

/** Solicitação mais recente do usuário nesta carona (se houver). */
export function useMyRequestForRide(rideId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.myRequestForRide(rideId ?? '', userId),
    enabled: !!rideId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ride_requests')
        .select('*')
        .eq('ride_id', rideId as string)
        .eq('passenger_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Caixa de entrada do condutor (RPC com dados públicos do passageiro + selo do RG). */
export function useDriverInbox(rideId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.driverInbox(rideId ?? ''),
    enabled: !!rideId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('ride_requests_for_driver', {
        _ride_id: rideId as string,
      });
      if (error) throw error;
      return data;
    },
  });
}
export type InboxRequest = NonNullable<ReturnType<typeof useDriverInbox>['data']>[number];

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.requests });
    qc.invalidateQueries({ queryKey: queryKeys.rides });
  };
}

export function useRequestSeat() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: { rideId: string; pickup: LatLng & { address: string } }) => {
      const { data, error } = await supabase.rpc('request_seat', {
        _ride_id: input.rideId,
        _pickup_address: input.pickup.address,
        _pickup_lat: input.pickup.lat,
        _pickup_lng: input.pickup.lng,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useAcceptRequest() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase.rpc('accept_request', { _request_id: requestId });
      if (error) throw error;
    },
    onSettled: invalidate, // em caso de "sem vagas", também atualiza a tela
  });
}

export function useRejectRequest() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ requestId, reason }: { requestId: string; reason: string }) => {
      const { error } = await supabase.rpc('reject_request', {
        _request_id: requestId,
        _reason: reason,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useCancelRequest() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ requestId, reason }: { requestId: string; reason?: string }) => {
      const { error } = await supabase.rpc('cancel_request', {
        _request_id: requestId,
        _reason: reason || undefined,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useCancelRide() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ rideId, reason }: { rideId: string; reason: string }) => {
      const { error } = await supabase.rpc('cancel_ride', { _ride_id: rideId, _reason: reason });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

/** Solicitações em tempo real (nova solicitação, aceite, recusa, cancelamento). RLS vale no Realtime. */
export function useRequestsRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`requests-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_requests' }, () => {
        qc.invalidateQueries({ queryKey: queryKeys.requests });
        qc.invalidateQueries({ queryKey: queryKeys.rides });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);
}
