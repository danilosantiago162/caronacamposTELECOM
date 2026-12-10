-- Helpers injetados em cada transação de teste (somem no ROLLBACK).
create schema if not exists tests;

-- Cria um usuário confirmado (dispara os triggers de perfil/papel). Devolve o id.
create or replace function tests.create_user(_email text, _name text default 'Aluno Teste')
returns uuid
language plpgsql
as $$
declare
  _id uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', _id, 'authenticated', 'authenticated',
          _email, extensions.crypt('Senha123', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', _name),
          now(), now());
  return _id;
end;
$$;

-- Passa a agir como o usuário (role authenticated + JWT claims), como o PostgREST faz.
create or replace function tests.authenticate_as(_user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', _user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.clear_authentication()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', null, true);
end;
$$;

-- Aprova RG, CNH e matrícula (válida) do usuário, direto como postgres.
create or replace function tests.approve_driver(_user_id uuid)
returns void
language plpgsql
as $$
begin
  insert into public.documents (user_id, type, storage_path, status, semester_ref, valid_until, reviewed_at)
  values
    (_user_id, 'rg', _user_id || '/rg-' || gen_random_uuid(), 'aprovado', null, null, now()),
    (_user_id, 'cnh', _user_id || '/cnh-' || gen_random_uuid(), 'aprovado', null, null, now()),
    (_user_id, 'enrollment', _user_id || '/mat-' || gen_random_uuid(), 'aprovado', '2026.2', current_date + 120, now());
  insert into public.user_roles (user_id, role) values (_user_id, 'driver') on conflict do nothing;
end;
$$;

grant usage on schema tests to authenticated;
grant execute on all functions in schema tests to authenticated;

-- RG enviado (status configurável) — exigido para solicitar vaga.
create or replace function tests.give_rg(_user_id uuid, _status public.doc_status default 'aprovado')
returns void
language plpgsql
as $$
begin
  insert into public.documents (user_id, type, storage_path, status, rejection_reason)
  values (_user_id, 'rg', _user_id || '/rg-' || gen_random_uuid(), _status,
          case when _status = 'rejeitado' then 'Ilegível' end);
end;
$$;
grant execute on all functions in schema tests to authenticated;
