// Teste de fumaça da Edge Function "maps" + publish_ride pela API real (usa usuários do seed).
// Uso: pnpm maps:smoke   (consome algumas chamadas da cota do Google)
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase = createClient(url, key, { auth: { persistSession: false } });
const { error: loginError } = await supabase.auth.signInWithPassword({
  email: 'dev.lucas@poli.ufrj.br',
  password: 'Carona123',
});
if (loginError) throw loginError;

const call = async (body) => {
  const { data, error } = await supabase.functions.invoke('maps', { body });
  if (error) throw new Error(`${body.action}: ${(await error.context?.text?.()) ?? error.message}`);
  return data;
};
const session = crypto.randomUUID();

const auto = await call({
  action: 'autocomplete',
  input: 'Praça Saens Peña',
  sessionToken: session,
});
console.log(
  'autocomplete:',
  auto.suggestions.slice(0, 3).map((s) => `${s.mainText} — ${s.secondaryText}`),
);
const place = await call({
  action: 'placeDetails',
  placeId: auto.suggestions[0].placeId,
  sessionToken: session,
});
console.log('placeDetails:', place);

const rev = await call({ action: 'reverseGeocode', point: { lat: -22.9205, lng: -43.2245 } });
console.log('reverseGeocode:', rev);

const ct = { lat: -22.8622, lng: -43.2294 };
const linhaVermelha = { lat: -22.885, lng: -43.238 };
const route = await call({
  action: 'route',
  origin: place,
  destination: ct,
  waypoints: [linhaVermelha],
});
console.log('route:', {
  distanceKm: route.distanceKm,
  durationMin: route.durationMin,
  polylineChars: route.polyline.length,
});

const { data: vehicle } = await supabase
  .from('vehicles')
  .select('id')
  .eq('plate', 'LUC4A12')
  .single();
const departure = new Date(Date.now() + 2 * 86400e3);
const { data: rideId, error: pubError } = await supabase.rpc('publish_ride', {
  _vehicle_id: vehicle.id,
  _direction: 'ida',
  _campus_id: '10000000-0000-0000-0000-000000000001',
  _neighborhood: place.neighborhood ?? 'Tijuca',
  _origin_address: place.address,
  _origin_lat: place.lat,
  _origin_lng: place.lng,
  _destination_address: 'Centro de Tecnologia (CT) - Cidade Universitária',
  _destination_lat: ct.lat,
  _destination_lng: ct.lng,
  _departure_at: departure.toISOString(),
  _seats_total: 3,
  _price_cents: 650,
  _waypoints: [{ label: 'Linha Vermelha', ...linhaVermelha }],
  _route_polyline: route.polyline,
  _distance_km: route.distanceKm,
  _duration_min: route.durationMin,
});
if (pubError) throw pubError;
const { data: saved } = await supabase
  .from('rides')
  .select(
    'neighborhood, distance_km, duration_min, seats_available, waypoints:ride_waypoints(label)',
  )
  .eq('id', rideId)
  .single();
console.log('publish_ride salvo:', saved);
const { error: cancelError } = await supabase.rpc('cancel_ride', {
  _ride_id: rideId,
  _reason: 'Teste automatizado',
});
console.log('cancelada (limpeza):', !cancelError);
