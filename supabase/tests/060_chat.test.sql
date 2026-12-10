-- Chat: lista de conversas, não lidas, lido/não lido e bloqueio após encerrar.
select plan(13);

create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
insert into ids values
  ('driver', tests.create_user('chat.driver@ufrj.br', 'Carla Condutora')),
  ('pass', tests.create_user('chat.pass@ufrj.br', 'Pedro Passageiro')),
  ('other', tests.create_user('chat.other@ufrj.br', 'Olga Outra'));
select tests.approve_driver((select v from ids where k = 'driver'));
select tests.give_rg((select v from ids where k = 'pass'));

insert into public.campuses (id, name, short_name, address, lat, lng)
  values ('00000000-0000-0000-0000-0000000000c6', 'Campus Teste Chat', 'TC', 'Fundão', -22.86, -43.23);
insert into public.vehicles (id, owner_id, plate, brand, model, color)
  select '00000000-0000-0000-0000-0000000000a6', v, 'CHA1T23', 'Fiat', 'Uno', 'Azul' from ids where k = 'driver';
insert into public.rides (id, driver_id, vehicle_id, direction, campus_id, neighborhood,
  origin_address, origin_lat, origin_lng, destination_address, destination_lat, destination_lng,
  departure_at, seats_total, seats_available, price_cents)
select '00000000-0000-0000-0000-0000000000b6', v, '00000000-0000-0000-0000-0000000000a6', 'ida',
  '00000000-0000-0000-0000-0000000000c6', 'Tijuca', 'Origem', -22.92, -43.22, 'Destino', -22.86, -43.23,
  now() + interval '1 day', 3, 3, 500
from ids where k = 'driver';

-- Passageiro solicita: a conversa já aparece para os dois, sem mensagens.
select tests.authenticate_as((select v from ids where k = 'pass'));
insert into ids select 'req', public.request_seat('00000000-0000-0000-0000-0000000000b6', 'Rua A', -22.92, -43.22);
select is((select other_name from public.my_conversations()), 'Carla Condutora',
  'passageiro vê a conversa com o condutor');

insert into public.messages (request_id, body) values ((select v from ids where k = 'req'), 'Oi! Posso levar mochila grande?');
insert into public.messages (request_id, body) values ((select v from ids where k = 'req'), 'É do lado do metrô.');
-- Na mesma transação now() é igual para as duas; separa no tempo para a ordem ficar determinística.
select tests.clear_authentication();
update public.messages set created_at = created_at - interval '1 minute' where body like 'Oi! Posso%';

select tests.authenticate_as((select v from ids where k = 'driver'));
select is((select unread_count from public.my_conversations()), 2, 'condutor tem 2 não lidas');
select is((select last_body from public.my_conversations()), 'É do lado do metrô.', 'lista traz a última mensagem');
select ok((select i_am_driver and can_send from public.my_conversations()), 'condutor pode responder');
select is(public.mark_messages_read((select v from ids where k = 'req')), 2, 'abrir a conversa marca as 2 como lidas');
select is((select unread_count from public.my_conversations()), 0, 'não lidas zeradas');
insert into public.messages (request_id, body) values ((select v from ids where k = 'req'), 'Pode sim!');

select tests.authenticate_as((select v from ids where k = 'pass'));
select is((select unread_count from public.my_conversations()), 1, 'passageiro tem 1 não lida');
select is((select count(*)::int from public.messages where read_at is not null and sender_id = auth.uid()), 2,
  'passageiro vê que as mensagens dele foram lidas');

select tests.authenticate_as((select v from ids where k = 'other'));
select is((select count(*)::int from public.my_conversations((select v from ids where k = 'req'))), 0,
  'terceiro não vê a conversa');
select throws_ok($$ select public.mark_messages_read((select v from ids where k = 'req')) $$,
  '42501', null, 'terceiro não marca mensagens como lidas');

-- Passageiro cancela: conversa vira somente leitura, mas o histórico continua acessível.
select tests.authenticate_as((select v from ids where k = 'pass'));
select lives_ok($$ select public.cancel_request((select v from ids where k = 'req')) $$, 'passageiro cancela a solicitação');
select ok((select not can_send from public.my_conversations((select v from ids where k = 'req'))),
  'conversa encerrada fica somente leitura');
select throws_like(
  $$ insert into public.messages (request_id, body) values ((select v from ids where k = 'req'), 'Ainda aí?') $$,
  '%row-level security%', 'não envia mensagem após cancelar');

select * from finish();
