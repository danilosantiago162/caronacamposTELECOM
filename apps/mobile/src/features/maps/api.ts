import { FunctionsHttpError } from '@supabase/supabase-js';
import { UserFacingError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type LatLng = { lat: number; lng: number };
export type PlaceSuggestion = { placeId: string; mainText: string; secondaryText: string };
export type ResolvedPlace = LatLng & {
  address: string;
  name?: string | null;
  neighborhood: string | null;
};
export type RouteInfo = { polyline: string; distanceKm: number; durationMin: number };

/** Chama a Edge Function "maps" (a chave do Google fica no servidor). */
async function callMaps<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('maps', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      if (payload?.error) throw new UserFacingError(payload.error);
    }
    throw error;
  }
  return data as T;
}

/** Token de sessão do Places: agrupa digitação + escolha numa única cobrança. */
export function newSessionToken() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const mapsApi = {
  autocomplete: (input: string, sessionToken: string, near?: LatLng) =>
    callMaps<{ suggestions: PlaceSuggestion[] }>({
      action: 'autocomplete',
      input,
      sessionToken,
      near,
    }),
  placeDetails: (placeId: string, sessionToken: string) =>
    callMaps<ResolvedPlace>({ action: 'placeDetails', placeId, sessionToken }),
  reverseGeocode: (point: LatLng) =>
    callMaps<Omit<ResolvedPlace, 'address'> & { address: string | null }>({
      action: 'reverseGeocode',
      point,
    }),
  route: (origin: LatLng, destination: LatLng, waypoints: LatLng[]) =>
    callMaps<RouteInfo>({ action: 'route', origin, destination, waypoints }),
};
