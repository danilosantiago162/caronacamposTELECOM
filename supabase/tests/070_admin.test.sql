-- Admin: fila de documentos, revisão (matrícula com semestre/validade), papel de condutor e ficha do usuário.
select plan(14);

create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
insert into ids values
  ('admin', tests.create_user('adm.admin@ufrj.br', 'Alice Admin')),
  ('admin2', tests.create_user('adm.admin2@ufrj.br', 'Beto Admin')),
  ('student', tests.create_user('adm.student@poli.ufrj.br', 'Sofia Aluna'));
insert into public.user_roles (user_id, role)
  select v, 'admin' from ids where k in ('admin', 'admin2');

-- Aluna envia os 3 documentos (como ela mesma).
select tests.authenticate_as((select v from ids where k = 'student'));
insert into public.documents (type, storage_path) values
  ('rg', (select v from ids where k = 'student') || '/rg.png'),
  ('cnh', (select v from ids where k = 'student') || '/cnh.png'),
  ('enrollment', (select v from ids where k = 'student') || '/mat.pdf');
select throws_ok($$ select * from public.admin_documents('pendente') $$, '42501', null,
  'aluno não acessa a fila de documentos');
select throws_ok($$ select * from public.admin_get_user((select v from ids where k = 'admin')) $$, '42501', null,
  'aluno não acessa a ficha de usuários');

select tests.authenticate_as((select v from ids where k = 'admin'));
select is((select count(*)::int from public.admin_documents('pendente', null, (select v from ids where k = 'student'))), 3,
  'admin vê os 3 documentos pendentes da aluna');
select is((select user_email from public.admin_documents('pendente', null, (select v from ids where k = 'student')) limit 1),
  'adm.student@poli.ufrj.br', 'fila traz o email do aluno');

select lives_ok($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/rg.png'), true) $$, 'admin aprova RG');
select throws_like($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/cnh.png'), false, '') $$,
  '%motivo%', 'rejeição exige motivo');
select lives_ok($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/cnh.png'), true) $$, 'admin aprova CNH');

select throws_like($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/mat.pdf'), true) $$,
  '%semestre e a validade%', 'matrícula exige semestre e validade');
select throws_like($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/mat.pdf'), true, null, '2026-2', public.today_br() + 90) $$,
  '%Semestre inválido%', 'semestre em formato errado é recusado');
select throws_like($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/mat.pdf'), true, null, '2026.2', public.today_br() - 1) $$,
  '%já passou%', 'validade no passado (data do Brasil) é recusada');
select lives_ok($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/mat.pdf'), true, null, '2026.2', public.today_br() + 90) $$,
  'admin aprova matrícula com semestre e validade');

select ok((select 'driver' = any(roles) and can_publish from public.admin_get_user((select v from ids where k = 'student'))),
  'com os 3 aprovados a aluna vira condutora');

-- Admin não revisa o próprio documento; outro admin pode.
select tests.authenticate_as((select v from ids where k = 'admin'));
insert into public.documents (type, storage_path) values ('rg', (select v from ids where k = 'admin') || '/rg-admin.png');
select throws_like($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/rg-admin.png'), true) $$,
  '%Outro administrador%', 'admin não aprova o próprio documento');
select tests.authenticate_as((select v from ids where k = 'admin2'));
select lives_ok($$ select public.admin_review_document(
  (select id from public.documents where storage_path like '%/rg-admin.png'), true) $$,
  'outro admin aprova');

select * from finish();
