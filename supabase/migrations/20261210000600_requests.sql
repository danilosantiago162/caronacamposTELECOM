-- =====================================================================
-- Solicitações: exigência de RG enviado + caixa de entrada do condutor
-- =====================================================================

-- Situação do RG mais recente do usuário ('pendente' | 'aprovado' | 'rejeitado' | null).
create function public.latest_rg_status(_user_id uuid)
returns public.doc_status
language sql
stable
security definer
set search_path = ''
as $$
  select d.status from public.documents d
  where d.user_id = _user_id and d.type = 'rg'
  order by d.created_at desc
  limit 1;
$$;
revoke execute on function public.latest_rg_status(uuid) from anon, public, authenticated;

-- request_seat: agora exige RG enviado (em análise ou aprovado).
create or replace function public.request_seat(
  _ride_id uuid,
  _pickup_address text,
  _pickup_lat double precision,
  _pickup_lng double precision
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public._require_user();
  _ride public.rides;
  _request_id uuid;
begin
  if coalesce(public.latest_rg_status(_uid)::text, 'rejeitado') = 'rejeitado' then
    raise exception 'Envie seu RG (em Perfil > Documentos) antes de solicitar uma vaga';
  end if;

  select * into _ride from public.rides where id = _ride_id;
  if not found then
    raise exception 'Carona não encontrada';
  end if;
  if _ride.driver_id = _uid then
    raise exception 'Você não pode solicitar vaga na sua própria carona';
  end if;
  if _ride.status <> 'aberta' or _ride.seats_available < 1 then
    raise exception 'Esta carona não está mais aceitando solicitações';
  end if;
  if _ride.departure_at <= now() then
    raise exception 'Esta carona já saiu';
  end if;
  if nullif(trim(_pickup_address), '') is null then
    raise exception 'Informe o ponto de embarque';
  end if;

  begin
    insert into public.ride_requests (ride_id, passenger_id, pickup_address, pickup_lat, pickup_lng, price_cents)
    values (_ride_id, _uid, trim(_pickup_address), _pickup_lat, _pickup_lng, _ride.price_cents)
    returning id into _request_id;
  exception when unique_violation then
    raise exception 'Você já tem uma solicitação ativa nesta carona';
  end;

  return _request_id;
end;
$$;

-- Caixa de entrada do condutor: solicitações da carona + dados públicos do passageiro
-- + selo de RG (sem expor o documento).
create function public.ride_requests_for_driver(_ride_id uuid)
returns table (
  id uuid,
  status public.request_status,
  pickup_address text,
  pickup_lat double precision,
  pickup_lng double precision,
  price_cents integer,
  reject_reason text,
  cancel_reason text,
  created_at timestamptz,
  accepted_at timestamptz,
  passenger_id uuid,
  passenger_name text,
  passenger_avatar_path text,
  passenger_course text,
  passenger_rg_status public.doc_status
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_ride_driver(_ride_id) then
    raise exception 'Carona não encontrada' using errcode = '42501';
  end if;
  return query
  select rr.id, rr.status, rr.pickup_address, rr.pickup_lat, rr.pickup_lng, rr.price_cents,
         rr.reject_reason, rr.cancel_reason, rr.created_at, rr.accepted_at,
         p.id, p.full_name, p.avatar_path, p.course, public.latest_rg_status(p.id)
  from public.ride_requests rr
  join public.profiles p on p.id = rr.passenger_id
  where rr.ride_id = _ride_id
  order by case rr.status when 'pendente' then 0 when 'aceita' then 1 else 2 end, rr.created_at;
end;
$$;
revoke execute on function public.ride_requests_for_driver(uuid) from anon, public;
grant execute on function public.ride_requests_for_driver(uuid) to authenticated;
