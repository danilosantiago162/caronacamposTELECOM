-- =====================================================================
-- Carona UFRJ — RPCs (regras de negócio) + job de expiração
-- Todas security definer com search_path vazio; validam auth.uid() internamente.
-- Erros de negócio: errcode P0001 com mensagem em português (exibida no app).
-- =====================================================================

create function public._require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
begin
  if _uid is null then
    raise exception 'Faça login para continuar' using errcode = '42501';
  end if;
  if public.is_suspended(_uid) then
    raise exception 'Sua conta está suspensa' using errcode = '42501';
  end if;
  return _uid;
end;
$$;

-- ---------------------------------------------------------------------
-- Situação de condutor do próprio usuário
-- ---------------------------------------------------------------------
create function public.my_driver_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'can_publish', public.can_publish_ride(auth.uid()),
    'documents', coalesce((
      select jsonb_object_agg(t.type, to_jsonb(t) - 'type')
      from (
        select distinct on (d.type) d.type, d.id, d.status, d.rejection_reason,
               d.semester_ref, d.valid_until, d.created_at
        from public.documents d
        where d.user_id = auth.uid()
        order by d.type, d.created_at desc
      ) t
    ), '{}'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------
-- Publicar carona (carona + pontos de passagem numa transação)
-- _waypoints: [{"label": "...", "lat": -22.9, "lng": -43.2}, ...]
-- ---------------------------------------------------------------------
create function public.publish_ride(
  _vehicle_id uuid,
  _direction public.ride_direction,
  _campus_id uuid,
  _neighborhood text,
  _origin_address text,
  _origin_lat double precision,
  _origin_lng double precision,
  _destination_address text,
  _destination_lat double precision,
  _destination_lng double precision,
  _departure_at timestamptz,
  _seats_total smallint,
  _price_cents integer,
  _waypoints jsonb default '[]'::jsonb,
  _route_polyline text default null,
  _distance_km numeric default null,
  _duration_min integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public._require_user();
  _ride_id uuid;
begin
  if not public.can_publish_ride(_uid) then
    raise exception 'Para publicar caronas, seus documentos (RG, CNH e matrícula vigente) precisam estar aprovados';
  end if;
  if not exists (select 1 from public.vehicles where id = _vehicle_id and owner_id = _uid and active) then
    raise exception 'Veículo inválido';
  end if;
  if not exists (select 1 from public.campuses where id = _campus_id and active) then
    raise exception 'Campus inválido';
  end if;
  if _departure_at <= now() then
    raise exception 'A saída precisa ser no futuro';
  end if;
  if jsonb_typeof(_waypoints) <> 'array' or jsonb_array_length(_waypoints) > 8 then
    raise exception 'No máximo 8 pontos de passagem';
  end if;

  insert into public.rides (driver_id, vehicle_id, direction, campus_id, neighborhood,
    origin_address, origin_lat, origin_lng, destination_address, destination_lat, destination_lng,
    route_polyline, distance_km, duration_min, departure_at, seats_total, seats_available, price_cents)
  values (_uid, _vehicle_id, _direction, _campus_id, trim(_neighborhood),
    _origin_address, _origin_lat, _origin_lng, _destination_address, _destination_lat, _destination_lng,
    _route_polyline, _distance_km, _duration_min, _departure_at, _seats_total, _seats_total, _price_cents)
  returning id into _ride_id;

  insert into public.ride_waypoints (ride_id, position, label, lat, lng)
  select _ride_id, (w.ord - 1)::smallint, w.value ->> 'label',
         (w.value ->> 'lat')::double precision, (w.value ->> 'lng')::double precision
  from jsonb_array_elements(_waypoints) with ordinality as w(value, ord);

  return _ride_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Passageiro solicita vaga
-- ---------------------------------------------------------------------
create function public.request_seat(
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

-- ---------------------------------------------------------------------
-- Condutor aceita — ATÔMICO: trava a carona (FOR UPDATE) antes de checar vagas.
-- Duas aceitações simultâneas serializam no lock; a segunda vê seats_available atualizado.
-- ---------------------------------------------------------------------
create function public.accept_request(_request_id uuid)
returns public.ride_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public._require_user();
  _req public.ride_requests;
  _ride public.rides;
begin
  select * into _req from public.ride_requests where id = _request_id for update;
  if not found then
    raise exception 'Solicitação não encontrada';
  end if;

  select * into _ride from public.rides where id = _req.ride_id for update;
  if _ride.driver_id <> _uid then
    raise exception 'Apenas o condutor pode aceitar' using errcode = '42501';
  end if;
  if _req.status <> 'pendente' then
    raise exception 'Esta solicitação não está mais pendente';
  end if;
  if _ride.status <> 'aberta' or _ride.seats_available < 1 then
    raise exception 'Não há vagas disponíveis nesta carona';
  end if;

  update public.rides
     set seats_available = seats_available - 1,
         status = case when seats_available - 1 = 0 then 'lotada'::public.ride_status else status end
   where id = _ride.id;

  update public.ride_requests
     set status = 'aceita', accepted_at = now()
   where id = _request_id
  returning * into _req;

  return _req;
end;
$$;

-- ---------------------------------------------------------------------
-- Condutor recusa (motivo obrigatório)
-- ---------------------------------------------------------------------
create function public.reject_request(_request_id uuid, _reason text)
returns public.ride_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public._require_user();
  _req public.ride_requests;
begin
  if char_length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Informe o motivo da recusa';
  end if;

  select rr.* into _req
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  where rr.id = _request_id and r.driver_id = _uid
  for update of rr;
  if not found then
    raise exception 'Solicitação não encontrada';
  end if;
  if _req.status <> 'pendente' then
    raise exception 'Esta solicitação não está mais pendente';
  end if;

  update public.ride_requests
     set status = 'recusada', reject_reason = trim(_reason), rejected_at = now()
   where id = _request_id
  returning * into _req;
  return _req;
end;
$$;

-- ---------------------------------------------------------------------
-- Passageiro cancela (devolve a vaga se já estava aceita)
-- ---------------------------------------------------------------------
create function public.cancel_request(_request_id uuid, _reason text default null)
returns public.ride_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := auth.uid(); -- suspensos também podem desistir
  _req public.ride_requests;
  _ride public.rides;
begin
  select * into _req from public.ride_requests
   where id = _request_id and passenger_id = _uid
   for update;
  if not found then
    raise exception 'Solicitação não encontrada';
  end if;
  if _req.status not in ('pendente', 'aceita') then
    raise exception 'Esta solicitação não pode mais ser cancelada';
  end if;

  select * into _ride from public.rides where id = _req.ride_id for update;
  if _ride.status in ('em_andamento', 'concluida') then
    raise exception 'A carona já saiu; não é possível cancelar';
  end if;

  if _req.status = 'aceita' and _ride.status in ('aberta', 'lotada') then
    update public.rides
       set seats_available = seats_available + 1,
           status = 'aberta'
     where id = _ride.id;
  end if;

  update public.ride_requests
     set status = 'cancelada', cancel_reason = nullif(trim(_reason), ''), canceled_at = now()
   where id = _request_id
  returning * into _req;
  return _req;
end;
$$;

-- ---------------------------------------------------------------------
-- Condutor cancela a carona (cancela as solicitações ativas em cascata)
-- ---------------------------------------------------------------------
create function public.cancel_ride(_ride_id uuid, _reason text)
returns public.rides
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
  _ride public.rides;
begin
  if char_length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Informe o motivo do cancelamento';
  end if;

  select * into _ride from public.rides where id = _ride_id and driver_id = _uid for update;
  if not found then
    raise exception 'Carona não encontrada';
  end if;
  if _ride.status not in ('aberta', 'lotada') then
    raise exception 'Esta carona não pode mais ser cancelada';
  end if;

  update public.ride_requests
     set status = 'cancelada',
         cancel_reason = 'Carona cancelada pelo condutor: ' || trim(_reason),
         canceled_at = now()
   where ride_id = _ride_id and status in ('pendente', 'aceita');

  update public.rides
     set status = 'cancelada', cancel_reason = trim(_reason), canceled_at = now()
   where id = _ride_id
  returning * into _ride;
  return _ride;
end;
$$;

-- ---------------------------------------------------------------------
-- Ciclo da carona
-- ---------------------------------------------------------------------
create function public.start_ride(_ride_id uuid)
returns public.rides
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public._require_user();
  _ride public.rides;
begin
  select * into _ride from public.rides where id = _ride_id and driver_id = _uid for update;
  if not found then
    raise exception 'Carona não encontrada';
  end if;
  if _ride.status not in ('aberta', 'lotada') then
    raise exception 'Esta carona não pode ser iniciada';
  end if;
  if _ride.departure_at > now() + interval '1 hour' then
    raise exception 'A carona só pode ser iniciada a partir de 1h antes da saída';
  end if;

  update public.ride_requests
     set status = 'recusada', reject_reason = 'A carona já saiu', rejected_at = now()
   where ride_id = _ride_id and status = 'pendente';

  update public.rides set status = 'em_andamento', started_at = now()
   where id = _ride_id
  returning * into _ride;
  return _ride;
end;
$$;

create function public.complete_ride(_ride_id uuid)
returns public.rides
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
  _ride public.rides;
begin
  select * into _ride from public.rides where id = _ride_id and driver_id = _uid for update;
  if not found then
    raise exception 'Carona não encontrada';
  end if;
  if _ride.status <> 'em_andamento' then
    raise exception 'Só é possível concluir uma carona em andamento';
  end if;

  update public.ride_requests
     set status = 'concluida', completed_at = now()
   where ride_id = _ride_id and status = 'aceita';

  update public.rides set status = 'concluida', completed_at = now()
   where id = _ride_id
  returning * into _ride;
  return _ride;
end;
$$;

-- Job: caronas esquecidas (6h após a saída).
--  em_andamento ou com aceitos -> concluida (aceitos viram concluídos)
--  sem nenhum aceito           -> cancelada (pendentes recusadas)
create function public.auto_close_stale_rides()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  _count integer := 0;
  _ride record;
begin
  for _ride in
    select r.id, r.status,
           exists (select 1 from public.ride_requests rr where rr.ride_id = r.id and rr.status = 'aceita') as has_accepted
    from public.rides r
    where r.status in ('aberta', 'lotada', 'em_andamento')
      and r.departure_at < now() - interval '6 hours'
    for update skip locked
  loop
    update public.ride_requests
       set status = 'recusada', reject_reason = 'A carona expirou', rejected_at = now()
     where ride_id = _ride.id and status = 'pendente';

    if _ride.status = 'em_andamento' or _ride.has_accepted then
      update public.ride_requests set status = 'concluida', completed_at = now()
       where ride_id = _ride.id and status = 'aceita';
      update public.rides
         set status = 'concluida', completed_at = now(), started_at = coalesce(started_at, departure_at)
       where id = _ride.id;
    else
      update public.rides
         set status = 'cancelada', cancel_reason = 'Expirada sem passageiros', canceled_at = now()
       where id = _ride.id;
    end if;
    _count := _count + 1;
  end loop;
  return _count;
end;
$$;

-- ---------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------
create function public.mark_messages_read(_request_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  _count integer;
begin
  if not public.is_request_participant(_request_id) then
    raise exception 'Conversa não encontrada' using errcode = '42501';
  end if;
  update public.messages
     set read_at = now()
   where request_id = _request_id and sender_id <> auth.uid() and read_at is null;
  get diagnostics _count = row_count;
  return _count;
end;
$$;

-- ---------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------
create function public._require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso restrito a administradores' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

create function public.admin_review_document(
  _document_id uuid,
  _approve boolean,
  _reason text default null,
  _semester_ref text default null,
  _valid_until date default null
)
returns public.documents
language plpgsql
security definer
set search_path = ''
as $$
declare
  _admin uuid := public._require_admin();
  _doc public.documents;
begin
  select * into _doc from public.documents where id = _document_id for update;
  if not found then
    raise exception 'Documento não encontrado';
  end if;
  if _doc.status <> 'pendente' then
    raise exception 'Este documento já foi revisado';
  end if;

  if _approve then
    if _doc.type = 'enrollment' and (_semester_ref is null or _valid_until is null) then
      raise exception 'Informe o semestre e a validade do comprovante de matrícula';
    end if;
    if _doc.type = 'enrollment' and _valid_until < current_date then
      raise exception 'A validade informada já passou';
    end if;
    update public.documents
       set status = 'aprovado', rejection_reason = null,
           semester_ref = case when type = 'enrollment' then _semester_ref end,
           valid_until = case when type = 'enrollment' then _valid_until end,
           reviewed_by = _admin, reviewed_at = now()
     where id = _document_id
    returning * into _doc;

    if public.can_publish_ride(_doc.user_id) then
      insert into public.user_roles (user_id, role, granted_by)
      values (_doc.user_id, 'driver', _admin)
      on conflict (user_id, role) do nothing;
    end if;
  else
    if char_length(trim(coalesce(_reason, ''))) < 3 then
      raise exception 'Informe o motivo da rejeição';
    end if;
    update public.documents
       set status = 'rejeitado', rejection_reason = trim(_reason),
           reviewed_by = _admin, reviewed_at = now()
     where id = _document_id
    returning * into _doc;
  end if;

  return _doc;
end;
$$;

-- Suspender: bloqueia ações e cancela caronas/solicitações futuras do usuário.
create function public.admin_set_suspended(_user_id uuid, _suspended boolean, _reason text default null)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  _admin uuid := public._require_admin();
  _profile public.profiles;
  _req record;
begin
  if _user_id = _admin then
    raise exception 'Você não pode suspender a si mesmo';
  end if;

  if _suspended then
    if char_length(trim(coalesce(_reason, ''))) < 3 then
      raise exception 'Informe o motivo da suspensão';
    end if;

    -- caronas futuras do suspenso
    update public.ride_requests rr
       set status = 'cancelada', cancel_reason = 'Carona cancelada pela moderação', canceled_at = now()
      from public.rides r
     where rr.ride_id = r.id and r.driver_id = _user_id
       and r.status in ('aberta', 'lotada') and rr.status in ('pendente', 'aceita');
    update public.rides
       set status = 'cancelada', cancel_reason = 'Cancelada pela moderação', canceled_at = now()
     where driver_id = _user_id and status in ('aberta', 'lotada');

    -- solicitações ativas do suspenso como passageiro (devolve vagas)
    for _req in
      select rr.id, rr.ride_id, rr.status
      from public.ride_requests rr join public.rides r on r.id = rr.ride_id
      where rr.passenger_id = _user_id and rr.status in ('pendente', 'aceita')
        and r.status in ('aberta', 'lotada')
      order by rr.ride_id
      for update of rr, r
    loop
      if _req.status = 'aceita' then
        update public.rides set seats_available = seats_available + 1, status = 'aberta'
         where id = _req.ride_id;
      end if;
      update public.ride_requests
         set status = 'cancelada', cancel_reason = 'Cancelada pela moderação', canceled_at = now()
       where id = _req.id;
    end loop;

    update public.profiles set suspended_at = now(), suspended_reason = trim(_reason)
     where id = _user_id returning * into _profile;
  else
    update public.profiles set suspended_at = null, suspended_reason = null
     where id = _user_id returning * into _profile;
  end if;

  if _profile.id is null then
    raise exception 'Usuário não encontrado';
  end if;
  return _profile;
end;
$$;

-- Lista de usuários para o admin (com email, que não fica em public.profiles)
create function public.admin_list_users(_search text default null)
returns table (
  id uuid,
  full_name text,
  email text,
  course text,
  roles public.app_role[],
  suspended_at timestamptz,
  suspended_reason text,
  pending_documents integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return query
  select p.id, p.full_name, u.email::text, p.course,
         array(select ur.role from public.user_roles ur where ur.user_id = p.id order by ur.role),
         p.suspended_at, p.suspended_reason,
         (select count(*)::int from public.documents d where d.user_id = p.id and d.status = 'pendente'),
         p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where _search is null
     or p.full_name ilike '%' || _search || '%'
     or u.email ilike '%' || _search || '%'
  order by p.created_at desc
  limit 200;
end;
$$;

-- ---------------------------------------------------------------------
-- Permissões das RPCs
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from anon, public;
grant execute on function
  public.my_driver_status(),
  public.publish_ride(uuid, public.ride_direction, uuid, text, text, double precision, double precision,
                      text, double precision, double precision, timestamptz, smallint, integer, jsonb,
                      text, numeric, integer),
  public.request_seat(uuid, text, double precision, double precision),
  public.accept_request(uuid),
  public.reject_request(uuid, text),
  public.cancel_request(uuid, text),
  public.cancel_ride(uuid, text),
  public.start_ride(uuid),
  public.complete_ride(uuid),
  public.mark_messages_read(uuid),
  public.admin_review_document(uuid, boolean, text, text, date),
  public.admin_set_suspended(uuid, boolean, text),
  public.admin_list_users(text)
to authenticated;
revoke execute on function public.auto_close_stale_rides() from authenticated;
revoke execute on function public._require_user() from authenticated;
revoke execute on function public._require_admin() from authenticated;

-- ---------------------------------------------------------------------
-- pg_cron: fecha caronas esquecidas a cada 30 min
-- ---------------------------------------------------------------------
create extension if not exists pg_cron;
select cron.schedule('auto-close-stale-rides', '*/30 * * * *', $$ select public.auto_close_stale_rides(); $$);
