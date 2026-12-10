-- Impede reenvio de um documento enquanto há outro do mesmo tipo aguardando análise
-- (evita inundar a fila do admin). Reenvio continua liberado após aprovação/rejeição.
create function public.has_pending_document(_user_id uuid, _type public.doc_type)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents
    where user_id = _user_id and type = _type and status = 'pendente'
  );
$$;
revoke execute on function public.has_pending_document(uuid, public.doc_type) from anon, public;
grant execute on function public.has_pending_document(uuid, public.doc_type) to authenticated;

drop policy "documentos: dono envia" on public.documents;
create policy "documentos: dono envia" on public.documents
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and not public.is_suspended((select auth.uid()))
    and split_part(storage_path, '/', 1) = (select auth.uid())::text
    and not public.has_pending_document((select auth.uid()), type)
  );
