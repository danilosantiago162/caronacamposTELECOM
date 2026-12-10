-- =====================================================================
-- Carona UFRJ — RLS, grants por coluna, Storage e Realtime
-- Princípio: o cliente só LÊ e faz escritas triviais (perfil, veículo, mensagem).
-- Mudanças de estado (carona, solicitação, documento) passam por RPCs.
-- =====================================================================

-- ---------- Defaults de dono (o cliente não informa user_id) ----------
alter table public.documents alter column user_id set default auth.uid();
alter table public.vehicles alter column owner_id set default auth.uid();
alter table public.rides alter column driver_id set default auth.uid();
alter table public.push_tokens alter column user_id set default auth.uid();

-- ---------- Helpers de participação (security definer evita recursão entre policies) ----------
create function public.is_ride_driver(_ride_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.rides where id = _ride_id and driver_id = auth.uid());
$$;

create function public.has_request_on_ride(_ride_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ride_requests where ride_id = _ride_id and passenger_id = auth.uid()
  );
$$;

create function public.is_request_participant(_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ride_requests rr
    join public.rides r on r.id = rr.ride_id
    where rr.id = _request_id
      and (rr.passenger_id = auth.uid() or r.driver_id = auth.uid())
  );
$$;

-- ---------- Grants: nada para anon; authenticated só o necessário ----------
revoke all on all tables in schema public from anon, authenticated;
-- Tabelas futuras também nascem sem grants automáticos (cada migration concede explicitamente).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;

-- Funções: nada para anon; helpers usados em policies continuam executáveis por authenticated.
revoke execute on all functions in schema public from anon, public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
grant execute on all functions in schema public to authenticated;
-- has_role com uid arbitrário permitiria sondar papéis alheios: só via is_admin().
revoke execute on function public.has_role(uuid, public.app_role) from authenticated;
-- Idem para a situação de documentos de terceiros (o app usa a RPC my_driver_status).
revoke execute on function public.can_publish_ride(uuid) from authenticated;

grant select on public.allowed_email_domains to anon, authenticated;
grant select on public.campuses, public.app_settings to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, course, avatar_path, pix_key) on public.profiles to authenticated;

grant select on public.profile_private to authenticated;
grant update (address, phone) on public.profile_private to authenticated;

grant select on public.user_roles to authenticated;

grant select on public.documents to authenticated;
grant insert (type, storage_path) on public.documents to authenticated;

grant select on public.vehicles to authenticated;
grant insert (plate, brand, model, color, km_per_liter) on public.vehicles to authenticated;
grant update (brand, model, color, km_per_liter, active) on public.vehicles to authenticated;

grant select on public.rides, public.ride_waypoints, public.ride_requests to authenticated;

grant select on public.messages to authenticated;
grant insert (request_id, body) on public.messages to authenticated;

grant select, delete on public.push_tokens to authenticated;
grant insert (token, platform) on public.push_tokens to authenticated;

-- ---------- RLS em todas as tabelas ----------
alter table public.allowed_email_domains enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.user_roles enable row level security;
alter table public.documents enable row level security;
alter table public.vehicles enable row level security;
alter table public.campuses enable row level security;
alter table public.rides enable row level security;
alter table public.ride_waypoints enable row level security;
alter table public.ride_requests enable row level security;
alter table public.messages enable row level security;
alter table public.app_settings enable row level security;
alter table public.push_tokens enable row level security;

-- allowed_email_domains / campuses / app_settings: leitura pública (dados não sensíveis)
create policy "domínios: leitura" on public.allowed_email_domains
  for select to anon, authenticated using (true);
create policy "campi: leitura" on public.campuses
  for select to authenticated using (true);
create policy "configurações: leitura" on public.app_settings
  for select to authenticated using (true);

-- profiles: dados públicos entre alunos logados; cada um edita o seu
create policy "perfis: leitura" on public.profiles
  for select to authenticated using (true);
create policy "perfis: dono edita" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- profile_private: só dono e admin
create policy "privado: dono ou admin lê" on public.profile_private
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "privado: dono edita" on public.profile_private
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- user_roles: dono ou admin lê; escrita só por RPC/service role
create policy "papéis: dono ou admin lê" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- documents: dono ou admin lê; dono envia (na própria pasta, se não suspenso)
create policy "documentos: dono ou admin lê" on public.documents
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "documentos: dono envia" on public.documents
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and not public.is_suspended((select auth.uid()))
    and split_part(storage_path, '/', 1) = (select auth.uid())::text
  );

-- vehicles: visíveis a logados (aparecem no perfil/carona); dono cadastra e edita
create policy "veículos: leitura" on public.vehicles
  for select to authenticated using (true);
create policy "veículos: dono cadastra" on public.vehicles
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and not public.is_suspended((select auth.uid())));
create policy "veículos: dono edita" on public.vehicles
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- rides: abertas/lotadas/em andamento são públicas; demais só para condutor, quem solicitou e admin
create policy "caronas: leitura" on public.rides
  for select to authenticated
  using (
    status in ('aberta', 'lotada', 'em_andamento')
    or driver_id = (select auth.uid())
    or public.has_request_on_ride(id)
    or (select public.is_admin())
  );

-- ride_waypoints: segue a visibilidade da carona
create policy "pontos de passagem: leitura" on public.ride_waypoints
  for select to authenticated
  using (exists (select 1 from public.rides r where r.id = ride_id));

-- ride_requests: passageiro, condutor da carona ou admin
create policy "solicitações: participantes leem" on public.ride_requests
  for select to authenticated
  using (
    passenger_id = (select auth.uid())
    or public.is_ride_driver(ride_id)
    or (select public.is_admin())
  );

-- messages: só os dois participantes leem e escrevem (admin não lê chat privado)
create policy "mensagens: participantes leem" on public.messages
  for select to authenticated
  using (public.is_request_participant(request_id));
create policy "mensagens: participantes escrevem" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and public.is_request_participant(request_id)
    and not public.is_suspended((select auth.uid()))
    and exists (
      select 1 from public.ride_requests rr
      where rr.id = request_id and rr.status in ('pendente', 'aceita')
    )
  );

-- push_tokens: só o dono
create policy "push: dono" on public.push_tokens
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- =====================================================================
-- Storage
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('documents', 'documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- documents/{uid}/arquivo — dono e admin leem; dono envia; ninguém sobrescreve/apaga (histórico)
create policy "docs storage: dono ou admin lê" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
create policy "docs storage: dono envia" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.is_suspended((select auth.uid()))
  );

-- avatars/{uid}/arquivo — logados leem (via signed URL); dono gerencia
create policy "avatars: logados leem" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');
create policy "avatars: dono envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: dono atualiza" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: dono apaga" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- Realtime (postgres_changes respeita RLS)
-- =====================================================================
alter publication supabase_realtime add table public.rides, public.ride_requests, public.messages;
