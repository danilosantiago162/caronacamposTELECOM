-- Datas de calendário (validade da matrícula) seguem o dia em Brasília, não o dia UTC.
create function public.today_br()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;
grant execute on function public.today_br() to authenticated;

create or replace function public.can_publish_ride(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.is_suspended(_user_id)
    and exists (select 1 from public.documents d
                where d.user_id = _user_id and d.type = 'rg' and d.status = 'aprovado')
    and exists (select 1 from public.documents d
                where d.user_id = _user_id and d.type = 'cnh' and d.status = 'aprovado')
    and exists (select 1 from public.documents d
                where d.user_id = _user_id and d.type = 'enrollment' and d.status = 'aprovado'
                  and d.valid_until >= public.today_br());
$$;
