-- =====================================================================
-- Seed de DESENVOLVIMENTO (idempotente: pode rodar várias vezes com `pnpm db:seed`).
-- Senha de todos os usuários: Carona123
-- Cada execução reposiciona as caronas de exemplo para AMANHÃ.
-- NÃO rode em produção.
-- =====================================================================

-- ---------- Campi (coordenadas aproximadas) ----------
insert into public.campuses (id, name, short_name, address, lat, lng) values
  ('10000000-0000-0000-0000-000000000001', 'Cidade Universitária (Fundão)', 'Fundão', 'Av. Pedro Calmon, 550 - Cidade Universitária, Rio de Janeiro', -22.8597, -43.2300),
  ('10000000-0000-0000-0000-000000000002', 'Praia Vermelha', 'Praia Vermelha', 'Av. Pasteur, 250 - Urca, Rio de Janeiro', -22.9543, -43.1675),
  ('10000000-0000-0000-0000-000000000003', 'IFCS - Largo de São Francisco', 'IFCS', 'Largo de São Francisco de Paula, 1 - Centro, Rio de Janeiro', -22.9046, -43.1810),
  ('10000000-0000-0000-0000-000000000004', 'Faculdade Nacional de Direito', 'FND', 'R. Moncorvo Filho, 8 - Centro, Rio de Janeiro', -22.9063, -43.1873),
  ('10000000-0000-0000-0000-000000000005', 'UFRJ Macaé', 'Macaé', 'Av. Aluízio da Silva Gomes, 50 - Granja dos Cavaleiros, Macaé', -22.3786, -41.7807)
on conflict (id) do update set name = excluded.name, address = excluded.address, lat = excluded.lat, lng = excluded.lng;

-- ---------- Usuários ----------
create temp table seed_users (id uuid, email text, full_name text, course text) on commit drop;
insert into seed_users values
  ('20000000-0000-0000-0000-000000000001', 'dev.admin@ufrj.br',           'Ana Administradora', null),
  ('20000000-0000-0000-0000-000000000002', 'dev.lucas@poli.ufrj.br',      'Lucas Andrade',      'Engenharia Elétrica'),
  ('20000000-0000-0000-0000-000000000003', 'dev.marina@ufrj.br',          'Marina Costa',       'Letras'),
  ('20000000-0000-0000-0000-000000000004', 'dev.rafael@ufrj.br',          'Rafael Souza',       'Física'),
  ('20000000-0000-0000-0000-000000000005', 'dev.bruno@ufrj.br',           'Bruno Lima',         'Arquitetura'),
  ('20000000-0000-0000-0000-000000000006', 'dev.julia@ufrj.br',           'Júlia Martins',      'Medicina'),
  ('20000000-0000-0000-0000-000000000007', 'dev.joao@poli.ufrj.br',       'João Pereira',       'Engenharia de Computação');

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', s.id, 'authenticated', 'authenticated', s.email,
  extensions.crypt('Carona123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', s.full_name),
  now(), now(), '', '', '', ''
from seed_users s
on conflict (id) do nothing;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), s.id::text, s.id,
  jsonb_build_object('sub', s.id::text, 'email', s.email, 'email_verified', true),
  'email', now(), now(), now()
from seed_users s
where not exists (select 1 from auth.identities i where i.user_id = s.id and i.provider = 'email');

update public.profiles p set course = s.course, full_name = s.full_name
from seed_users s where p.id = s.id;

update public.profile_private set address = 'Endereço de teste, 100 - Rio de Janeiro', phone = '21999990000'
where user_id in (select id from seed_users);

insert into public.user_roles (user_id, role) values
  ('20000000-0000-0000-0000-000000000001', 'admin')
on conflict do nothing;

-- ---------- Documentos ----------
-- Os arquivos (imagens de exemplo) são enviados ao Storage pelo scripts/db-seed.mjs depois deste SQL.
-- Versões antigas do seed usavam .jpg sem arquivo: remove esses registros.
delete from public.documents where storage_path like '%/seed-%.jpg';
-- Condutores aprovados: Lucas, Marina, Rafael. Pendente na fila do admin: Bruno.
insert into public.documents (user_id, type, storage_path, status, semester_ref, valid_until, reviewed_by, reviewed_at)
select u.id, t.type::public.doc_type, u.id || '/seed-' || t.type || '.png', 'aprovado',
  case when t.type = 'enrollment' then '2026.2' end,
  case when t.type = 'enrollment' then public.today_br() + 120 end,
  '20000000-0000-0000-0000-000000000001', now()
from (values ('20000000-0000-0000-0000-000000000002'::uuid),
             ('20000000-0000-0000-0000-000000000003'::uuid),
             ('20000000-0000-0000-0000-000000000004'::uuid)) as u(id)
cross join (values ('rg'), ('cnh'), ('enrollment')) as t(type)
on conflict (storage_path) do update set valid_until = excluded.valid_until;

insert into public.documents (user_id, type, storage_path)
select '20000000-0000-0000-0000-000000000005', t.type::public.doc_type,
  '20000000-0000-0000-0000-000000000005/seed-' || t.type || '.png'
from (values ('rg'), ('cnh'), ('enrollment')) as t(type)
-- reaplicar o seed devolve os documentos do Bruno para a fila do admin
on conflict (storage_path) do update set status = 'pendente', rejection_reason = null, semester_ref = null,
  valid_until = null, reviewed_by = null, reviewed_at = null;
delete from public.user_roles where user_id = '20000000-0000-0000-0000-000000000005' and role = 'driver';

-- Passageiros com RG aprovado (exigido para solicitar vaga): Júlia e João.
insert into public.documents (user_id, type, storage_path, status, reviewed_by, reviewed_at)
values ('20000000-0000-0000-0000-000000000006', 'rg', '20000000-0000-0000-0000-000000000006/seed-rg.png',
        'aprovado', '20000000-0000-0000-0000-000000000001', now()),
       ('20000000-0000-0000-0000-000000000007', 'rg', '20000000-0000-0000-0000-000000000007/seed-rg.png',
        'aprovado', '20000000-0000-0000-0000-000000000001', now())
on conflict (storage_path) do nothing;

insert into public.user_roles (user_id, role)
select id, 'driver' from (values ('20000000-0000-0000-0000-000000000002'::uuid),
                                 ('20000000-0000-0000-0000-000000000003'::uuid),
                                 ('20000000-0000-0000-0000-000000000004'::uuid)) v(id)
on conflict do nothing;

-- ---------- Veículos ----------
insert into public.vehicles (id, owner_id, plate, brand, model, color) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'LUC4A12', 'Fiat', 'Argo', 'Prata'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', 'MAR2B34', 'Hyundai', 'HB20', 'Branco'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004', 'RAF7C56', 'Chevrolet', 'Onix', 'Preto')
on conflict (id) do nothing;

-- ---------- Caronas (amanhã, horário de Brasília; a 5ª sai logo após o seed) ----------
-- Reaplicar o seed reseta status/vagas e apaga solicitações/mensagens das caronas de exemplo.
delete from public.ride_requests where ride_id::text like '40000000-%';

insert into public.rides (id, driver_id, vehicle_id, direction, campus_id, neighborhood,
  origin_address, origin_lat, origin_lng, destination_address, destination_lat, destination_lng,
  distance_km, duration_min, departure_at, seats_total, seats_available, price_cents, status)
values
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001',
   'ida', '10000000-0000-0000-0000-000000000001', 'Tijuca',
   'Praça Afonso Pena - Tijuca, Rio de Janeiro', -22.9205, -43.2245,
   'Centro de Tecnologia (CT) - Cidade Universitária', -22.8622, -43.2294,
   14.8, 28, ((public.today_br() + 1) + time '07:20') at time zone 'America/Sao_Paulo', 3, 3, 600, 'aberta'),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002',
   'ida', '10000000-0000-0000-0000-000000000001', 'Tijuca',
   'Praça Saens Peña - Tijuca, Rio de Janeiro', -22.9246, -43.2327,
   'Faculdade de Letras - Cidade Universitária', -22.8573, -43.2268,
   15.6, 30, ((public.today_br() + 1) + time '07:35') at time zone 'America/Sao_Paulo', 2, 2, 700, 'aberta'),
  ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000003',
   'ida', '10000000-0000-0000-0000-000000000001', 'Tijuca',
   'Praça Varnhagen - Tijuca, Rio de Janeiro', -22.9269, -43.2369,
   'CCMN - Cidade Universitária', -22.8418, -43.2367,
   16.9, 32, ((public.today_br() + 1) + time '08:00') at time zone 'America/Sao_Paulo', 4, 4, 600, 'aberta'),
  ('40000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001',
   'volta', '10000000-0000-0000-0000-000000000001', 'Tijuca',
   'Centro de Tecnologia (CT) - Cidade Universitária', -22.8622, -43.2294,
   'Praça Afonso Pena - Tijuca, Rio de Janeiro', -22.9205, -43.2245,
   14.8, 35, ((public.today_br() + 1) + time '18:10') at time zone 'America/Sao_Paulo', 3, 3, 600, 'aberta'),
  -- Saindo 40 min depois do seed: serve para testar "Iniciar"/"Concluir" (rode pnpm db:seed antes).
  ('40000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001',
   'volta', '10000000-0000-0000-0000-000000000001', 'Tijuca',
   'Centro de Tecnologia (CT) - Cidade Universitária', -22.8622, -43.2294,
   'Praça Saens Peña - Tijuca, Rio de Janeiro', -22.9246, -43.2327,
   15.2, 34, now() + interval '40 minutes', 3, 3, 600, 'aberta')
on conflict (id) do update set
  departure_at = excluded.departure_at, seats_available = excluded.seats_total, status = 'aberta',
  cancel_reason = null, started_at = null, completed_at = null, canceled_at = null;

delete from public.ride_waypoints where ride_id::text like '40000000-%';
insert into public.ride_waypoints (ride_id, position, label, lat, lng) values
  ('40000000-0000-0000-0000-000000000001', 0, 'Rua Conde de Bonfim', -22.9240, -43.2290),
  ('40000000-0000-0000-0000-000000000001', 1, 'Linha Vermelha', -22.8850, -43.2380),
  ('40000000-0000-0000-0000-000000000004', 0, 'Linha Vermelha', -22.8850, -43.2380);

-- Lucas: 1 aceita (Júlia) + 1 pendente (João) na carona das 7h20 -> 2 vagas, como no mockup
insert into public.ride_requests (id, ride_id, passenger_id, pickup_address, pickup_lat, pickup_lng,
  price_cents, status, accepted_at) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000006',
   'Rua Uruguai, 200 - Tijuca', -22.9300, -43.2400, 600, 'aceita', now()),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000007',
   'Praça Afonso Pena - Tijuca', -22.9205, -43.2245, 600, 'pendente', null);
update public.rides set seats_available = 2 where id = '40000000-0000-0000-0000-000000000001';
-- Marina: 1 aceita -> 1 vaga
insert into public.ride_requests (id, ride_id, passenger_id, pickup_address, pickup_lat, pickup_lng,
  price_cents, status, accepted_at) values
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006',
   'Praça Saens Peña - Tijuca', -22.9246, -43.2327, 700, 'aceita', now());
update public.rides set seats_available = 1 where id = '40000000-0000-0000-0000-000000000002';
-- Rafael: 1 aceito (João) -> 3 vagas
insert into public.ride_requests (id, ride_id, passenger_id, pickup_address, pickup_lat, pickup_lng,
  price_cents, status, accepted_at) values
  ('50000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000007',
   'Praça Varnhagen - Tijuca', -22.9269, -43.2369, 600, 'aceita', now());
update public.rides set seats_available = 3 where id = '40000000-0000-0000-0000-000000000003';

-- Lucas: carona que sai em 40 min com João confirmado -> 2 vagas
insert into public.ride_requests (id, ride_id, passenger_id, pickup_address, pickup_lat, pickup_lng,
  price_cents, status, accepted_at) values
  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000007',
   'Rua Haddock Lobo, 100 - Tijuca', -22.9180, -43.2170, 600, 'aceita', now());
update public.rides set seats_available = 2 where id = '40000000-0000-0000-0000-000000000005';

insert into public.messages (request_id, sender_id, body, created_at) values
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000007', 'Oi Lucas! Posso embarcar na praça às 7h20?', now() - interval '10 minutes');
