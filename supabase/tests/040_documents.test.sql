-- Envio de documentos e veículos pelo cliente.
select plan(7);

create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
insert into ids values ('u', tests.create_user('docs.teste@ufrj.br', 'Dora Docs'));

select tests.authenticate_as((select v from ids where k = 'u'));

select lives_ok(
  $$ insert into public.documents (type, storage_path) values ('rg', auth.uid() || '/rg-1.jpg') $$,
  'envia RG na própria pasta');
select throws_ok(
  $$ insert into public.documents (type, storage_path) values ('rg', auth.uid() || '/rg-2.jpg') $$,
  '42501', null, 'não reenvia RG enquanto o anterior está pendente');
select lives_ok(
  $$ insert into public.documents (type, storage_path) values ('cnh', auth.uid() || '/cnh-1.jpg') $$,
  'outro tipo pode ser enviado em paralelo');

select tests.clear_authentication();
update public.documents set status = 'rejeitado', rejection_reason = 'Foto ilegível'
 where storage_path like '%/rg-1.jpg';
select tests.authenticate_as((select v from ids where k = 'u'));
select lives_ok(
  $$ insert into public.documents (type, storage_path) values ('rg', auth.uid() || '/rg-3.jpg') $$,
  'após rejeição, pode reenviar');

-- veículos
select lives_ok(
  $$ insert into public.vehicles (plate, brand, model, color) values ('DOC1A23', 'Fiat', 'Mobi', 'Vermelho') $$,
  'cadastra veículo (dono = auth.uid())');
select throws_ok(
  $$ update public.vehicles set plate = 'XYZ9999' where plate = 'DOC1A23' $$,
  '42501', null, 'placa não pode ser alterada depois do cadastro');
select lives_ok(
  $$ update public.vehicles set active = false where plate = 'DOC1A23' $$,
  'dono desativa o veículo');

select * from finish();
