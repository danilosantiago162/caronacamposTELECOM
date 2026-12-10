import type { Tables } from '@carona/shared';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';

export type Campus = Tables<'campuses'>;

export function useCampuses() {
  return useQuery({
    queryKey: queryKeys.campuses,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('campuses')
        .select('*')
        .eq('active', true)
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}
