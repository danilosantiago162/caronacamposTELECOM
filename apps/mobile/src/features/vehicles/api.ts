import type { Tables, VehicleInput } from '@carona/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserId } from '@/features/auth/session';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';

export type Vehicle = Tables<'vehicles'>;

export function useMyVehicles() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.vehicles(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('owner_id', userId)
        .eq('active', true)
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

export function useVehicle(vehicleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.vehicle(vehicleId ?? ''),
    enabled: !!vehicleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('id', vehicleId as string)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

function useInvalidateVehicles() {
  const userId = useUserId();
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.vehicles(userId) });
    qc.invalidateQueries({ queryKey: ['vehicle'] });
  };
}

export function useCreateVehicle() {
  const invalidate = useInvalidateVehicles();
  return useMutation({
    mutationFn: async (input: VehicleInput) => {
      const { error } = await supabase.from('vehicles').insert({
        plate: input.plate,
        brand: input.brand,
        model: input.model,
        color: input.color,
        km_per_liter: input.kmPerLiter,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useUpdateVehicle(vehicleId: string) {
  const invalidate = useInvalidateVehicles();
  return useMutation({
    mutationFn: async (input: Omit<VehicleInput, 'plate'>) => {
      const { error } = await supabase
        .from('vehicles')
        .update({
          brand: input.brand,
          model: input.model,
          color: input.color,
          km_per_liter: input.kmPerLiter,
        })
        .eq('id', vehicleId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** Remoção lógica: caronas antigas continuam apontando para o veículo. */
export function useDeactivateVehicle() {
  const invalidate = useInvalidateVehicles();
  return useMutation({
    mutationFn: async (vehicleId: string) => {
      const { error } = await supabase
        .from('vehicles')
        .update({ active: false })
        .eq('id', vehicleId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}
