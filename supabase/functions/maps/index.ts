// Edge Function "maps": proxy para Google Maps Platform (a chave nunca vai para o app).
//   Places API (New)  -> autocomplete, placeDetails
//   Geocoding API     -> reverseGeocode (ponto tocado no mapa -> endereço)
//   Routes API        -> route (polyline + distância + duração)
// Só aceita usuários logados (token verificado aqui dentro; verify_jwt=false no config.toml).
import { createClient } from 'npm:@supabase/supabase-js@2';

const GOOGLE_KEY = Deno.env.get('GOOGLE_MAPS_API_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

// Centro aproximado do Rio, usado como viés quando o app não manda localização.
const RIO = { latitude: -22.9068, longitude: -43.1729 };

type LatLng = { lat: number; lng: number };

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isLatLng(v: unknown): v is LatLng {
  const p = v as LatLng;
  return (
    !!p &&
    typeof p.lat === 'number' &&
    typeof p.lng === 'number' &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lng) <= 180
  );
}

async function requireUser(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Faça login para continuar');
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sessão inválida');
  return data.user;
}

async function google(url: string, init: RequestInit & { fieldMask?: string } = {}) {
  const headers = new Headers(init.headers);
  headers.set('X-Goog-Api-Key', GOOGLE_KEY);
  if (init.fieldMask) headers.set('X-Goog-FieldMask', init.fieldMask);
  if (init.body) headers.set('Content-Type', 'application/json');
  const res = await fetch(url, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Google API error', res.status, JSON.stringify(body).slice(0, 500));
    throw new HttpError(502, 'Serviço de mapas indisponível no momento');
  }
  return body;
}

type AddressComponent = { longText?: string; long_name?: string; types: string[] };

/** Bairro a partir dos componentes de endereço (Places New usa longText; Geocoding usa long_name). */
function neighborhoodOf(components: AddressComponent[] = []) {
  const order = [
    'sublocality_level_1',
    'sublocality',
    'neighborhood',
    'administrative_area_level_4',
  ];
  for (const type of order) {
    const c = components.find((x) => x.types.includes(type));
    const name = c?.longText ?? c?.long_name;
    if (name) return name;
  }
  return null;
}

// ---------------------------------------------------------------- ações
async function autocomplete(body: { input?: unknown; sessionToken?: unknown; near?: unknown }) {
  const input = typeof body.input === 'string' ? body.input.trim() : '';
  if (input.length < 3) return { suggestions: [] };
  if (input.length > 200) throw new HttpError(400, 'Texto muito longo');
  const center = isLatLng(body.near) ? { latitude: body.near.lat, longitude: body.near.lng } : RIO;
  const data = await google('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    fieldMask: 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',
    body: JSON.stringify({
      input,
      languageCode: 'pt-BR',
      regionCode: 'br',
      includedRegionCodes: ['br'],
      sessionToken: typeof body.sessionToken === 'string' ? body.sessionToken : undefined,
      locationBias: { circle: { center, radius: 50000 } },
    }),
  });
  type Suggestion = {
    placePrediction?: {
      placeId: string;
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
    };
  };
  return {
    suggestions: ((data.suggestions ?? []) as Suggestion[])
      .filter((s) => s.placePrediction)
      .map((s) => ({
        placeId: s.placePrediction!.placeId,
        mainText: s.placePrediction!.structuredFormat?.mainText?.text ?? '',
        secondaryText: s.placePrediction!.structuredFormat?.secondaryText?.text ?? '',
      })),
  };
}

async function placeDetails(body: { placeId?: unknown; sessionToken?: unknown }) {
  const placeId = typeof body.placeId === 'string' ? body.placeId : '';
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) throw new HttpError(400, 'Local inválido');
  const params = new URLSearchParams({ languageCode: 'pt-BR', regionCode: 'br' });
  if (typeof body.sessionToken === 'string') params.set('sessionToken', body.sessionToken);
  const data = await google(`https://places.googleapis.com/v1/places/${placeId}?${params}`, {
    fieldMask: 'id,displayName,formattedAddress,location,addressComponents',
  });
  return {
    address: data.formattedAddress as string,
    name: (data.displayName?.text as string | undefined) ?? null,
    lat: data.location.latitude as number,
    lng: data.location.longitude as number,
    neighborhood: neighborhoodOf(data.addressComponents),
  };
}

async function reverseGeocode(body: { point?: unknown }) {
  if (!isLatLng(body.point)) throw new HttpError(400, 'Ponto inválido');
  const params = new URLSearchParams({
    latlng: `${body.point.lat},${body.point.lng}`,
    language: 'pt-BR',
    result_type: 'street_address|route|premise',
    key: GOOGLE_KEY,
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
  const data = await res.json();
  if (data.status === 'ZERO_RESULTS') {
    return { address: null, neighborhood: null, lat: body.point.lat, lng: body.point.lng };
  }
  if (data.status !== 'OK') {
    console.error('Geocoding error', data.status, data.error_message);
    throw new HttpError(502, 'Serviço de mapas indisponível no momento');
  }
  const first = data.results[0];
  return {
    address: first.formatted_address as string,
    neighborhood: neighborhoodOf(first.address_components),
    lat: body.point.lat,
    lng: body.point.lng,
  };
}

async function route(body: { origin?: unknown; destination?: unknown; waypoints?: unknown }) {
  const waypoints = Array.isArray(body.waypoints) ? body.waypoints : [];
  if (!isLatLng(body.origin) || !isLatLng(body.destination) || !waypoints.every(isLatLng)) {
    throw new HttpError(400, 'Pontos da rota inválidos');
  }
  if (waypoints.length > 8) throw new HttpError(400, 'No máximo 8 pontos de passagem');
  const loc = (p: LatLng) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });
  const data = await google('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    fieldMask: 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
    body: JSON.stringify({
      origin: loc(body.origin),
      destination: loc(body.destination),
      intermediates: (waypoints as LatLng[]).map(loc),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
      polylineEncoding: 'ENCODED_POLYLINE',
      languageCode: 'pt-BR',
      units: 'METRIC',
    }),
  });
  const r = data.routes?.[0];
  if (!r) throw new HttpError(422, 'Não encontramos uma rota entre esses pontos');
  return {
    polyline: r.polyline.encodedPolyline as string,
    distanceKm: Math.round((r.distanceMeters ?? 0) / 10) / 100,
    durationMin: Math.round(parseInt(String(r.duration ?? '0s'), 10) / 60),
  };
}

const actions = { autocomplete, placeDetails, reverseGeocode, route } as const;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Método não permitido');
    await requireUser(req);
    if (!GOOGLE_KEY) throw new HttpError(500, 'GOOGLE_MAPS_API_KEY não configurada');
    const body = await req.json().catch(() => ({}));
    const action = actions[body?.action as keyof typeof actions];
    if (!action) throw new HttpError(400, 'Ação inválida');
    return json(await action(body));
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: 'Erro interno' }, 500);
  }
});
