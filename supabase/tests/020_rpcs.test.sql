-- Testes das RPCs de negócio. Roda dentro de BEGIN…ROLLBACK.
select plan(30);

create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;

insert into ids values
  ('driver', tests.create_user('driver.rpc@ufrj.br', 'Diego Condutor')),
  ('rookie', tests.create_user('rookie.rpc@ufrj.br', 'Renata Sem Docs')),
  ('p1', tests.create_user('p1.rpc@ufrj.br', 'Paula Um')),
  ('p2', tests.create_user('p2.rpc@poli.ufrj.br', 'Pedro Dois')),
  ('admin', tests.create_user('admin.rpc@ufrj.br', 'Ana Admin'));
insert into public.user_roles (user_id, role) select v, 'admin' from ids where k = 'admin';
select tests.approve_driver((select v from ids where k = 'driver'));
select tests.give_rg(v) from ids where k in ('p1', 'p2');

insert into public.campuses (id, name, short_name, address, lat, lng)
  values ('00000000-0000-0000-0000-0000000000c2', 'Campus Teste RPC', 'Teste', 'Fundão', -22.86, -43.23);
insert into public.vehicles (id, owner_id, plate, brand, model, color)
  select '00000000-0000-0000-0000-0000000000a2', v, 'RPC1B23', 'VW', 'Gol', 'Branco' from ids where k = 'driver';
insert into public.vehicles (id, owner_id, plate, brand, model, color)
  select '00000000-0000-0000-0000-0000000000a3', v, 'RPC9Z99', 'VW', 'Up', 'Preto' from ids where k = 'rookie';

-- ---------- publish_ride ----------
select tests.authenticate_as((select v from ids where k = 'rookie'));
select throws_like(
  $$ select public.publish_ride('00000000-0000-0000-0000-0000000000a3', 'ida', '00000000-0000-0000-0000-0000000000c2',
       'Tijuca', 'Praça Afonso Pena', -22.92, -43.22, 'CT', -22.86, -43.23, now() + interval '1 day', 2::smallint, 500) $$,
  '%documentos%', 'sem documentos aprovados não publica');

select tests.authenticate_as((select v from ids where k = 'driver'));
select throws_like(
  $$ select public.publish_ride('00000000-0000-0000-0000-0000000000a3', 'ida', '00000000-0000-0000-0000-0000000000c2',
       'Tijuca', 'Praça Afonso Pena', -22.92, -43.22, 'CT', -22.86, -43.23, now() + interval '1 day', 2::smallint, 500) $$,
  '%Veículo inválido%', 'não publica com carro de outra pessoa');
select throws_like(
  $$ select public.publish_ride('00000000-0000-0000-0000-0000000000a2', 'ida', '00000000-0000-0000-0000-0000000000c2',
       'Tijuca', 'Praça Afonso Pena', -22.92, -43.22, 'CT', -22.86, -43.23, now() - interval '1 hour', 2::smallint, 500) $$,
  '%futuro%', 'saída no passado é rejeitada');

insert into ids
select 'ride', public.publish_ride('00000000-0000-0000-0000-0000000000a2', 'ida', '00000000-0000-0000-0000-0000000000c2',
  'Tijuca', 'Praça Afonso Pena', -22.92, -43.22, 'CT - Fundão', -22.86, -43.23,
  now() + interval '30 minutes', 1::smallint, 600,
  '[{"label":"Rua Conde de Bonfim","lat":-22.92,"lng":-43.23},{"label":"Linha Vermelha","lat":-22.88,"lng":-43.24}]'::jsonb,
  'abc_polyline', 14.2, 25);
select is((select count(*)::int from public.ride_waypoints where ride_id = (select v from ids where k = 'ride')), 2,
  'pontos de passagem salvos em ordem');
select is((select seats_available::int from public.rides where id = (select v from ids where k = 'ride')), 1,
  'vagas disponíveis = total');
select is((public.my_driver_status() ->> 'can_publish')::boolean, true, 'my_driver_status reflete aptidão');

-- matrícula vencida bloqueia publicação
select tests.clear_authentication();
update public.documents set valid_until = public.today_br() - 1
 where user_id = (select v from ids where k = 'driver') and type = 'enrollment';
select tests.authenticate_as((select v from ids where k = 'driver'));
select is((public.my_driver_status() ->> 'can_publish')::boolean, false, 'matrícula vencida tira a aptidão');
select tests.clear_authentication();
update public.documents set valid_until = public.today_br() + 100
 where user_id = (select v from ids where k = 'driver') and type = 'enrollment';

-- ---------- request_seat ----------
select tests.authenticate_as((select v from ids where k = 'driver'));
select throws_like($$ select public.request_seat((select v from ids where k = 'ride'), 'X', -22.9, -43.2) $$,
  '%própria carona%', 'condutor não solicita a própria carona');

select tests.authenticate_as((select v from ids where k = 'p1'));
insert into ids select 'r1', public.request_seat((select v from ids where k = 'ride'), 'Rua A, 1', -22.92, -43.23);
select is((select status::text from public.ride_requests where id = (select v from ids where k = 'r1')), 'pendente',
  'solicitação nasce pendente');
select is((select price_cents from public.ride_requests where id = (select v from ids where k = 'r1')), 600,
  'valor é congelado na solicitação');
select throws_like($$ select public.request_seat((select v from ids where k = 'ride'), 'Rua A, 1', -22.92, -43.23) $$,
  '%já tem uma solicitação ativa%', 'não pode ter duas solicitações ativas na mesma carona');

select tests.authenticate_as((select v from ids where k = 'p2'));
insert into ids select 'r2', public.request_seat((select v from ids where k = 'ride'), 'Rua B, 2', -22.92, -43.23);
select throws_like($$ select public.accept_request((select v from ids where k = 'r2')) $$,
  '%Apenas o condutor%', 'passageiro não aceita solicitação');

-- ---------- reject / accept ----------
select tests.authenticate_as((select v from ids where k = 'driver'));
select throws_like($$ select public.reject_request((select v from ids where k = 'r2'), '') $$,
  '%motivo%', 'recusa exige motivo');
select lives_ok($$ select public.accept_request((select v from ids where k = 'r1')) $$, 'condutor aceita');
select is((select status::text || '/' || seats_available from public.rides where id = (select v from ids where k = 'ride')),
  'lotada/0', 'última vaga -> carona lotada');
select throws_like($$ select public.accept_request((select v from ids where k = 'r2')) $$,
  '%Não há vagas%', 'sem vaga não aceita (sem overbooking)');
select lives_ok($$ select public.reject_request((select v from ids where k = 'r2'), 'Carro cheio, desculpe') $$,
  'recusa com motivo');
select is((select reject_reason from public.ride_requests where id = (select v from ids where k = 'r2')),
  'Carro cheio, desculpe', 'motivo da recusa fica registrado para o passageiro');

-- ---------- cancel_request devolve vaga ----------
select tests.authenticate_as((select v from ids where k = 'p1'));
select lives_ok($$ select public.cancel_request((select v from ids where k = 'r1'), 'Mudei de planos') $$,
  'passageiro cancela solicitação aceita');
select is((select status::text || '/' || seats_available from public.rides where id = (select v from ids where k = 'ride')),
  'aberta/1', 'cancelamento de aceita devolve a vaga e reabre a carona');
insert into ids select 'r3', public.request_seat((select v from ids where k = 'ride'), 'Rua A, 1', -22.92, -43.23);
select ok(true, 'após cancelar, pode solicitar de novo');

-- ---------- chat ----------
insert into public.messages (request_id, body) values ((select v from ids where k = 'r3'), 'Oi!');
select tests.authenticate_as((select v from ids where k = 'driver'));
select is(public.mark_messages_read((select v from ids where k = 'r3')), 1, 'condutor marca como lida');
select is((select count(*)::int from public.messages where request_id = (select v from ids where k = 'r3') and read_at is null),
  0, 'mensagem fica lida');

-- ---------- ciclo da carona ----------
select lives_ok($$ select public.accept_request((select v from ids where k = 'r3')) $$, 'aceita de novo');
select lives_ok($$ select public.start_ride((select v from ids where k = 'ride')) $$, 'condutor inicia a carona');
select lives_ok($$ select public.complete_ride((select v from ids where k = 'ride')) $$, 'condutor conclui a carona');
select is((select status::text || '/' || (completed_at is not null)::text from public.ride_requests where id = (select v from ids where k = 'r3')),
  'concluida/true', 'solicitação aceita vira concluída com timestamp (histórico)');

-- ---------- admin ----------
select tests.authenticate_as((select v from ids where k = 'driver'));
select throws_like($$ select public.admin_set_suspended((select v from ids where k = 'p1'), true, 'teste') $$,
  '%administradores%', 'não-admin não suspende ninguém');

select tests.authenticate_as((select v from ids where k = 'rookie'));
insert into public.documents (type, storage_path) values ('enrollment', auth.uid() || '/mat.pdf');
select tests.authenticate_as((select v from ids where k = 'admin'));
select throws_like(
  $$ select public.admin_review_document((select id from public.documents where storage_path like '%/mat.pdf'), true) $$,
  '%semestre%', 'aprovar matrícula exige semestre e validade');
select lives_ok(
  $$ select public.admin_set_suspended((select v from ids where k = 'p1'), true, 'Comportamento inadequado') $$,
  'admin suspende usuário');

select * from finish();
