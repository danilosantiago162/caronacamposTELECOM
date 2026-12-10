-- =====================================================================
-- Carona UFRJ — schema base (tabelas, enums, helpers, triggers)
-- RLS, policies e grants ficam em 20261210000200_rls.sql
-- =====================================================================

-- ---------- Enums ----------
create type public.app_role as enum ('passenger', 'driver', 'admin');
create type public.doc_type as enum ('rg', 'cnh', 'enrollment');
create type public.doc_status as enum ('pendente', 'aprovado', 'rejeitado');
create type public.ride_direction as enum ('ida', 'volta');
create type public.ride_status as enum ('aberta', 'lotada', 'em_andamento', 'concluida', 'cancelada');
create type public.request_status as enum ('pendente', 'aceita', 'recusada', 'cancelada', 'concluida');

-- ---------- Utilitário: updated_at ----------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Domínios de email aceitos ----------
create table public.allowed_email_domains (
  domain text primary key check (domain = lower(domain))
);
insert into public.allowed_email_domains (domain) values ('ufrj.br'), ('poli.ufrj.br');

-- ---------- Perfis ----------
-- Dados visíveis a outros usuários logados.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 120),
  course text check (course is null or char_length(course) <= 120),
  avatar_path text,
  pix_key text check (pix_key is null or char_length(pix_key) <= 140),
  suspended_at timestamptz,
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Dados sensíveis (LGPD): só o dono e admins. Tabela separada porque RLS filtra linhas, não colunas.
create table public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  address text check (address is null or char_length(address) <= 300),
  phone text check (phone is null or phone ~ '^\+?\d{10,13}$'),
  updated_at timestamptz not null default now()
);
create trigger profile_private_updated_at before update on public.profile_private
  for each row execute function public.set_updated_at();

-- ---------- Papéis ----------
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles (id),
  primary key (user_id, role)
);

-- ---------- Documentos ----------
-- Histórico preservado: cada envio é uma linha nova.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.doc_type not null,
  storage_path text not null unique,
  status public.doc_status not null default 'pendente',
  rejection_reason text,
  semester_ref text check (semester_ref is null or semester_ref ~ '^\d{4}\.[12]$'),
  valid_until date,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint documents_rejection_needs_reason
    check (status <> 'rejeitado' or nullif(trim(rejection_reason), '') is not null),
  constraint documents_enrollment_needs_validity
    check (type <> 'enrollment' or status <> 'aprovado' or (semester_ref is not null and valid_until is not null))
);
create index documents_user_type_idx on public.documents (user_id, type, created_at desc);
create index documents_pending_idx on public.documents (created_at) where status = 'pendente';

-- ---------- Veículos ----------
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  plate text not null check (plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  brand text not null check (char_length(brand) between 2 and 40),
  model text not null check (char_length(model) between 1 and 60),
  color text not null check (char_length(color) between 3 and 30),
  km_per_liter numeric(4, 1) not null default 10 check (km_per_liter > 0 and km_per_liter <= 50),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Uma placa só pode estar ativa em uma conta.
create unique index vehicles_active_plate_uidx on public.vehicles (plate) where active;
create index vehicles_owner_idx on public.vehicles (owner_id);
create trigger vehicles_updated_at before update on public.vehicles
  for each row execute function public.set_updated_at();

-- ---------- Campi ----------
create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_name text not null,
  address text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  active boolean not null default true
);

-- ---------- Caronas ----------
create table public.rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id),
  direction public.ride_direction not null,
  campus_id uuid not null references public.campuses (id),
  -- bairro do lado "não campus" (origem na ida, destino na volta) — usado no filtro
  neighborhood text not null check (char_length(neighborhood) between 2 and 80),
  origin_address text not null,
  origin_lat double precision not null check (origin_lat between -90 and 90),
  origin_lng double precision not null check (origin_lng between -180 and 180),
  destination_address text not null,
  destination_lat double precision not null check (destination_lat between -90 and 90),
  destination_lng double precision not null check (destination_lng between -180 and 180),
  route_polyline text,
  distance_km numeric(6, 2) check (distance_km is null or distance_km >= 0),
  duration_min integer check (duration_min is null or duration_min >= 0),
  departure_at timestamptz not null,
  seats_total smallint not null check (seats_total between 1 and 6),
  seats_available smallint not null,
  price_cents integer not null check (price_cents between 0 and 10000),
  status public.ride_status not null default 'aberta',
  cancel_reason text,
  started_at timestamptz,
  completed_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rides_seats_range check (seats_available between 0 and seats_total)
);
create index rides_search_idx on public.rides (direction, campus_id, departure_at) where status = 'aberta';
create index rides_driver_idx on public.rides (driver_id, departure_at desc);
create index rides_status_departure_idx on public.rides (status, departure_at);
create trigger rides_updated_at before update on public.rides
  for each row execute function public.set_updated_at();

create table public.ride_waypoints (
  ride_id uuid not null references public.rides (id) on delete cascade,
  position smallint not null check (position between 0 and 7),
  label text not null check (char_length(label) between 2 and 120),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  primary key (ride_id, position)
);

-- ---------- Solicitações ----------
create table public.ride_requests (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides (id) on delete cascade,
  passenger_id uuid not null references public.profiles (id) on delete cascade,
  pickup_address text not null,
  pickup_lat double precision not null check (pickup_lat between -90 and 90),
  pickup_lng double precision not null check (pickup_lng between -180 and 180),
  status public.request_status not null default 'pendente',
  -- valor congelado no momento da solicitação (base do histórico financeiro)
  price_cents integer not null check (price_cents >= 0),
  reject_reason text,
  cancel_reason text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  rejected_at timestamptz,
  canceled_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint ride_requests_reject_needs_reason
    check (status <> 'recusada' or nullif(trim(reject_reason), '') is not null)
);
-- Um passageiro não pode ter duas solicitações ativas na mesma carona.
create unique index ride_requests_one_active_uidx on public.ride_requests (ride_id, passenger_id)
  where status in ('pendente', 'aceita');
create index ride_requests_passenger_idx on public.ride_requests (passenger_id, created_at desc);
create index ride_requests_ride_idx on public.ride_requests (ride_id, status);
create trigger ride_requests_updated_at before update on public.ride_requests
  for each row execute function public.set_updated_at();

-- ---------- Chat ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.ride_requests (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_request_idx on public.messages (request_id, created_at);
create index messages_unread_idx on public.messages (request_id) where read_at is null;

-- ---------- Fora do MVP (modelado) ----------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values
  ('fuel_price_per_liter_cents', '650'),
  ('bus_fare_cents', '470'),
  ('default_km_per_liter', '10');

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Helpers de autorização (security definer: evitam recursão de RLS)
-- =====================================================================
create function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  );
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(auth.uid(), 'admin');
$$;

create function public.is_suspended(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select suspended_at is not null from public.profiles where id = _user_id), true);
$$;

-- Condutor apto: não suspenso, RG e CNH aprovados e matrícula aprovada e válida hoje.
create function public.can_publish_ride(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.is_suspended(_user_id)
    and exists (select 1 from public.documents d
                where d.user_id = _user_id and d.type = 'rg' and d.status = 'aprovado')
    and exists (select 1 from public.documents d
                where d.user_id = _user_id and d.type = 'cnh' and d.status = 'aprovado')
    and exists (select 1 from public.documents d
                where d.user_id = _user_id and d.type = 'enrollment' and d.status = 'aprovado'
                  and d.valid_until >= (now() at time zone 'America/Sao_Paulo')::date);
$$;

-- =====================================================================
-- Triggers de auth.users
-- =====================================================================
-- 1) Bloqueia emails fora dos domínios permitidos (validação no servidor, não só no app).
create function public.enforce_institutional_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _domain text := lower(split_part(new.email, '@', 2));
begin
  if new.email is null or not exists (
    select 1 from public.allowed_email_domains where domain = _domain
  ) then
    raise exception 'Use seu email institucional da UFRJ'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger enforce_institutional_email
  before insert or update of email on auth.users
  for each row execute function public.enforce_institutional_email();

-- 2) Cria perfil + papel de passageiro para todo usuário novo.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    case
      when char_length(trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''))) >= 3
        then left(trim(new.raw_user_meta_data ->> 'full_name'), 120)
      else 'Aluno UFRJ'
    end
  );
  insert into public.profile_private (user_id) values (new.id);
  insert into public.user_roles (user_id, role) values (new.id, 'passenger');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
