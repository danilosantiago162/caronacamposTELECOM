-- Solicitações: exigência de RG e caixa de entrada do condutor.
select plan(7);

create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
insert into ids values
  ('driver', tests.create_user('req.driver@ufrj.br', 'Rui Condutor')),
  ('norg', tests.create_user('req.norg@ufrj.br', 'Nina Sem RG')),
  ('rejected', tests.create_user('req.rej@ufrj.br', 'Rita Rejeitada')),
  ('pending', tests.create_user('req.pend@ufrj.br', 'Paulo Pendente')),
  ('other', tests.create_user('req.other@ufrj.br', 'Otto Outro'));
select tests.approve_driver((select v from ids where k = 'driver'));
select tests.give_rg((select v from ids where k = 'rejected'), 'rejeitado');
select tests.give_rg((select v from ids where k = 'pending'), 'pendente');

insert into public.campuses (id, name, short_name, address, lat, lng)
  values ('00000000-0000-0000-0000-0000000000c5', 'Campus Teste Req', 'TR', 'Fundão', -22.86, -43.23);
insert into public.vehicles (id, owner_id, plate, brand, model, color)
  select '00000000-0000-0000-0000-0000000000a5', v, 'REQ1A23', 'Fiat', 'Uno', 'Azul' from ids where k = 'driver';
insert into public.rides (id, driver_id, vehicle_id, direction, campus_id, neighborhood,
  origin_address, origin_lat, origin_lng, destination_address, destination_lat, destination_lng,
  departure_at, seats_total, seats_available, price_cents)
select '00000000-0000-0000-0000-0000000000b5', v, '00000000-0000-0000-0000-0000000000a5', 'ida',
  '00000000-0000-0000-0000-0000000000c5', 'Tijuca', 'Origem', -22.92, -43.22, 'Destino', -22.86, -43.23,
  now() + interval '1 day', 3, 3, 500
from ids where k = 'driver';

select tests.authenticate_as((select v from ids where k = 'norg'));
select throws_like($$ select public.request_seat('00000000-0000-0000-0000-0000000000b5', 'Rua A', -22.92, -43.22) $$,
  '%Envie seu RG%', 'sem RG não solicita vaga');

select tests.authenticate_as((select v from ids where k = 'rejected'));
select throws_like($$ select public.request_seat('00000000-0000-0000-0000-0000000000b5', 'Rua A', -22.92, -43.22) $$,
  '%Envie seu RG%', 'RG rejeitado não solicita vaga');

select tests.authenticate_as((select v from ids where k = 'pending'));
select lives_ok($$ select public.request_seat('00000000-0000-0000-0000-0000000000b5', 'Rua B', -22.92, -43.22) $$,
  'RG em análise já permite solicitar');

select tests.authenticate_as((select v from ids where k = 'driver'));
select is((select count(*)::int from public.ride_requests_for_driver('00000000-0000-0000-0000-0000000000b5')), 1,
  'condutor vê a solicitação na caixa de entrada');
select is((select passenger_rg_status::text from public.ride_requests_for_driver('00000000-0000-0000-0000-0000000000b5')),
  'pendente', 'condutor vê o selo do RG (não o documento)');
select is((select passenger_name from public.ride_requests_for_driver('00000000-0000-0000-0000-0000000000b5')),
  'Paulo Pendente', 'caixa traz o nome do passageiro');

select tests.authenticate_as((select v from ids where k = 'other'));
select throws_ok($$ select * from public.ride_requests_for_driver('00000000-0000-0000-0000-0000000000b5') $$,
  '42501', null, 'outro usuário não acessa a caixa de entrada da carona');

select * from finish();
