-- Etapa 10: lista de conversas do chat (uma por solicitação).
-- O chat é 1:1 entre passageiro e condutor, ligado à solicitação (ride_requests).
-- Leitura/escrita das mensagens continuam pelas policies de public.messages;
-- esta função só monta a lista com o outro participante, a última mensagem e o nº de não lidas.

create function public.my_conversations(_request_id uuid default null)
returns table (
  request_id uuid,
  request_status public.request_status,
  ride_id uuid,
  ride_status public.ride_status,
  departure_at timestamptz,
  origin_address text,
  destination_address text,
  i_am_driver boolean,
  other_id uuid,
  other_name text,
  other_avatar_path text,
  last_body text,
  last_at timestamptz,
  last_sender_id uuid,
  unread_count integer,
  can_send boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    rr.id,
    rr.status,
    r.id,
    r.status,
    r.departure_at,
    r.origin_address,
    r.destination_address,
    r.driver_id = auth.uid(),
    other.id,
    other.full_name,
    other.avatar_path,
    lm.body,
    lm.created_at,
    lm.sender_id,
    coalesce(un.n, 0)::integer,
    rr.status in ('pendente', 'aceita') and not public.is_suspended(auth.uid())
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  join public.profiles other
    on other.id = case when r.driver_id = auth.uid() then rr.passenger_id else r.driver_id end
  left join lateral (
    select m.body, m.created_at, m.sender_id
    from public.messages m
    where m.request_id = rr.id
    order by m.created_at desc
    limit 1
  ) lm on true
  left join lateral (
    select count(*) as n
    from public.messages m
    where m.request_id = rr.id and m.sender_id <> auth.uid() and m.read_at is null
  ) un on true
  where (rr.passenger_id = auth.uid() or r.driver_id = auth.uid())
    and (
      -- conversa específica: sempre (mesmo encerrada, para ler o histórico)
      rr.id = _request_id
      -- lista geral: solicitações ativas ou que já tiveram mensagens
      or (_request_id is null and (lm.created_at is not null or rr.status in ('pendente', 'aceita')))
    )
  order by coalesce(lm.created_at, rr.created_at) desc
  limit 100;
$$;

revoke execute on function public.my_conversations(uuid) from anon, public;
grant execute on function public.my_conversations(uuid) to authenticated;
