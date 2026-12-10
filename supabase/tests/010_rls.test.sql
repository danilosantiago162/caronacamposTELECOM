-- Testes de RLS / grants. Roda dentro de BEGIN…ROLLBACK (scripts/db-test.mjs).
select plan(24);

-- ---------- Cenário ----------
create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;

insert into ids values
  ('alice', tests.create_user('alice.rls@ufrj.br', 'Alice Passageira')),
  ('bob',   tests.create_user('bob.rls@poli.ufrj.br', 'Bob Condutor')),
  ('carol', tests.create_user('carol.rls@ufrj.br', 'Carol Curiosa')),
  ('admin', tests.create_user('admin.rls@ufrj.br', 'Admin Teste'));
insert into public.user_roles (user_id, role) select v, 'admin' from ids where k = 'admin';
select tests.approve_driver((select v from ids where k = 'bob'));

update public.profile_private set address = 'Rua Secreta, 123', phone = '21999990000'
  where user_id = (select v from ids where k = 'alice');
insert into public.documents (user_id, type, storage_path)
  select v, 'rg', v || '/rg-alice.jpg' from ids where k = 'alice';

insert into public.campuses (id, name, short_name, address, lat, lng)
  values ('00000000-0000-0000-0000-0000000000c1', 'Campus Teste RLS', 'Teste', 'Ilha do Fundão', -22.86, -43.23);
insert into public.vehicles (id, owner_id, plate, brand, model, color)
  select '00000000-0000-0000-0000-0000000000a1', v, 'TST1A23', 'Fiat', 'Argo', 'Prata' from ids where k = 'bob';
insert into public.rides (id, driver_id, vehicle_id, direction, campus_id, neighborhood,
  origin_address, origin_lat, origin_lng, destination_address, destination_lat, destination_lng,
  departure_at, seats_total, seats_available, price_cents)
select '00000000-0000-0000-0000-0000000000b1', v, '00000000-0000-0000-0000-0000000000a1', 'ida',
  '00000000-0000-0000-0000-0000000000c1', 'Tijuca', 'Praça Afonso Pena', -22.92, -43.22,
  'CT - Fundão', -22.86, -43.23, now() + interval '1 day', 3, 3, 600
from ids where k = 'bob';
insert into public.ride_requests (id, ride_id, passenger_id, pickup_address, pickup_lat, pickup_lng, price_cents)
select '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', v,
  'Rua Conde de Bonfim, 100', -22.92, -43.23, 600
from ids where k = 'alice';
insert into public.messages (request_id, sender_id, body)
select '00000000-0000-0000-0000-0000000000d1', v, 'Oi, posso embarcar na praça?' from ids where k = 'alice';

-- ---------- Triggers de cadastro ----------
select throws_ok(
  $$ select tests.create_user('intruso@gmail.com') $$,
  '23514', null, 'email fora da UFRJ é bloqueado no banco');
select ok(
  (select count(*) = 1 from public.user_roles r join ids on ids.v = r.user_id
   where ids.k = 'alice' and r.role = 'passenger'),
  'novo usuário ganha perfil + papel passenger');
select is(
  (select full_name from public.profiles where id = (select v from ids where k = 'alice')),
  'Alice Passageira', 'nome vem do metadata do cadastro');

-- ---------- Como Carol (terceira) ----------
select tests.authenticate_as((select v from ids where k = 'carol'));

select is((select count(*)::int from public.profile_private
           where user_id = (select v from ids where k = 'alice')), 0,
  'terceiro não lê endereço/telefone de outro usuário');
select is((select count(*)::int from public.documents), 0,
  'terceiro não lê documentos de ninguém');
select is((select count(*)::int from public.ride_requests), 0,
  'terceiro não vê solicitações alheias');
select is((select count(*)::int from public.messages), 0,
  'terceiro não lê o chat alheio');
select is((select count(*)::int from public.profiles
           where id = (select v from ids where k = 'alice')), 1,
  'perfil público (nome/foto) é visível a logados');
select is((select count(*)::int from public.rides
           where id = '00000000-0000-0000-0000-0000000000b1'), 1,
  'carona aberta é visível a todos os logados');
select throws_ok(
  $$ insert into public.messages (request_id, body) values ('00000000-0000-0000-0000-0000000000d1', 'oi') $$,
  '42501', null, 'terceiro não escreve no chat alheio');
select throws_ok(
  $$ update public.profiles set suspended_at = null where id = auth.uid() $$,
  '42501', null, 'usuário não mexe na própria suspensão (grant por coluna)');
select throws_ok(
  $$ update public.rides set seats_available = 0 $$,
  '42501', null, 'cliente não altera carona diretamente (só via RPC)');
select throws_ok(
  $$ insert into public.user_roles (user_id, role) values (auth.uid(), 'admin') $$,
  '42501', null, 'usuário não se promove a admin');
select throws_ok(
  $$ insert into public.documents (type, storage_path)
     values ('rg', (select v from ids where k = 'alice') || '/forjado.jpg') $$,
  '42501', null, 'não envia documento na pasta de outro usuário');

-- ---------- Como Alice (passageira) ----------
select tests.authenticate_as((select v from ids where k = 'alice'));

select is((select address from public.profile_private where user_id = auth.uid()),
  'Rua Secreta, 123', 'dono lê os próprios dados privados');
select is((select count(*)::int from public.documents), 1, 'dono lê os próprios documentos');
select is((select count(*)::int from public.messages), 1, 'participante lê o chat');
select lives_ok(
  $$ insert into public.messages (request_id, body) values ('00000000-0000-0000-0000-0000000000d1', 'Obrigada!') $$,
  'participante escreve no chat');
select throws_ok(
  $$ update public.ride_requests set status = 'aceita' $$,
  '42501', null, 'passageiro não se auto-aceita');

-- ---------- Como Bob (condutor) ----------
select tests.authenticate_as((select v from ids where k = 'bob'));

select is((select count(*)::int from public.ride_requests), 1, 'condutor vê solicitações da sua carona');
select is((select count(*)::int from public.profile_private
           where user_id = (select v from ids where k = 'alice')), 0,
  'condutor não vê endereço do passageiro');

-- ---------- Como admin ----------
select tests.authenticate_as((select v from ids where k = 'admin'));

select is((select count(*)::int from public.documents
           where user_id in (select v from ids where k in ('alice', 'bob'))), 4,
  'admin lê documentos de todos');
select is((select count(*)::int from public.messages), 0, 'admin não lê chat privado');

-- ---------- Anônimo ----------
select tests.clear_authentication();
set local role anon;
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anônimo não lê perfis');

select * from finish();
