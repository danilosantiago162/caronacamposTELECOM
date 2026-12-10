-- Etapa 11: telas de admin.
--  * admin_documents: fila de documentos com os dados do aluno (email vem de auth.users).
--  * admin_get_user: ficha de um usuário para a moderação.
--  * admin_review_document: validade pela data do Brasil, formato do semestre e
--    bloqueio de autorrevisão.

create function public.admin_documents(
  _status public.doc_status default null,
  _document_id uuid default null,
  _user_id uuid default null
)
returns table (
  id uuid,
  type public.doc_type,
  status public.doc_status,
  storage_path text,
  rejection_reason text,
  semester_ref text,
  valid_until date,
  created_at timestamptz,
  reviewed_at timestamptz,
  reviewer_name text,
  user_id uuid,
  user_name text,
  user_email text,
  user_course text,
  user_avatar_path text,
  user_suspended boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return query
  select d.id, d.type, d.status, d.storage_path, d.rejection_reason, d.semester_ref, d.valid_until,
         d.created_at, d.reviewed_at, rv.full_name,
         p.id, p.full_name, u.email::text, p.course, p.avatar_path, p.suspended_at is not null
  from public.documents d
  join public.profiles p on p.id = d.user_id
  join auth.users u on u.id = d.user_id
  left join public.profiles rv on rv.id = d.reviewed_by
  where (_status is null or d.status = _status)
    and (_document_id is null or d.id = _document_id)
    and (_user_id is null or d.user_id = _user_id)
  -- fila (pendentes): mais antigos primeiro; revisados: mais recentes primeiro
  order by case when d.status = 'pendente' then d.created_at end asc nulls last,
           coalesce(d.reviewed_at, d.created_at) desc
  limit 200;
end;
$$;

create function public.admin_get_user(_user_id uuid)
returns table (
  id uuid,
  full_name text,
  email text,
  course text,
  avatar_path text,
  phone text,
  roles public.app_role[],
  suspended_at timestamptz,
  suspended_reason text,
  can_publish boolean,
  rides_offered integer,
  requests_made integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return query
  select p.id, p.full_name, u.email::text, p.course, p.avatar_path, pp.phone,
         array(select ur.role from public.user_roles ur where ur.user_id = p.id order by ur.role),
         p.suspended_at, p.suspended_reason,
         public.can_publish_ride(p.id),
         (select count(*)::int from public.rides r where r.driver_id = p.id),
         (select count(*)::int from public.ride_requests rr where rr.passenger_id = p.id),
         p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.profile_private pp on pp.user_id = p.id
  where p.id = _user_id;
end;
$$;

create or replace function public.admin_review_document(
  _document_id uuid,
  _approve boolean,
  _reason text default null,
  _semester_ref text default null,
  _valid_until date default null
)
returns public.documents
language plpgsql
security definer
set search_path = ''
as $$
declare
  _admin uuid := public._require_admin();
  _doc public.documents;
begin
  select * into _doc from public.documents where id = _document_id for update;
  if not found then
    raise exception 'Documento não encontrado';
  end if;
  if _doc.user_id = _admin then
    raise exception 'Outro administrador precisa revisar seus documentos';
  end if;
  if _doc.status <> 'pendente' then
    raise exception 'Este documento já foi revisado';
  end if;

  if _approve then
    if _doc.type = 'enrollment' then
      if _semester_ref is null or _valid_until is null then
        raise exception 'Informe o semestre e a validade do comprovante de matrícula';
      end if;
      if _semester_ref !~ '^\d{4}\.[12]$' then
        raise exception 'Semestre inválido: use o formato 2026.1 ou 2026.2';
      end if;
      if _valid_until < public.today_br() then
        raise exception 'A validade informada já passou';
      end if;
    end if;
    update public.documents
       set status = 'aprovado', rejection_reason = null,
           semester_ref = case when type = 'enrollment' then _semester_ref end,
           valid_until = case when type = 'enrollment' then _valid_until end,
           reviewed_by = _admin, reviewed_at = now()
     where id = _document_id
    returning * into _doc;

    if public.can_publish_ride(_doc.user_id) then
      insert into public.user_roles (user_id, role, granted_by)
      values (_doc.user_id, 'driver', _admin)
      on conflict (user_id, role) do nothing;
    end if;
  else
    if char_length(trim(coalesce(_reason, ''))) < 3 then
      raise exception 'Informe o motivo da rejeição';
    end if;
    update public.documents
       set status = 'rejeitado', rejection_reason = trim(_reason),
           reviewed_by = _admin, reviewed_at = now()
     where id = _document_id
    returning * into _doc;
  end if;

  return _doc;
end;
$$;

revoke execute on function public.admin_documents(public.doc_status, uuid, uuid) from anon, public;
revoke execute on function public.admin_get_user(uuid) from anon, public;
grant execute on function public.admin_documents(public.doc_status, uuid, uuid) to authenticated;
grant execute on function public.admin_get_user(uuid) to authenticated;
