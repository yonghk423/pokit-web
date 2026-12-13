begin;

create table public.daylight_chat_messages (
  id uuid primary key default gen_random_uuid(),
  owner_hash text not null check (owner_hash ~ '^[a-f0-9]{64}$'),
  network_hash text,
  client_id uuid,
  sender text not null check (sender in ('visitor', 'operator')),
  body text not null check (char_length(body) between 1 and 40000),
  created_at timestamptz not null default now(),
  thread_ts text,
  slack_ts text unique,
  unique (owner_hash, client_id)
);
create index daylight_chat_history on public.daylight_chat_messages(owner_hash, created_at);
create index daylight_chat_rate on public.daylight_chat_messages(network_hash, created_at);
create index daylight_chat_expiry on public.daylight_chat_messages(created_at);
alter table public.daylight_chat_messages enable row level security;
revoke all on public.daylight_chat_messages from public, anon, authenticated;
grant select,insert,update,delete on public.daylight_chat_messages to service_role;

-- One opaque browser session per inquiry. Reserve before sending to Slack so
-- double clicks and concurrent initial messages cannot create competing roots.
create function public.daylight_chat_reserve(
  p_owner text, p_network text, p_client uuid, p_body text, p_first boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  prior public.daylight_chat_messages;
  root_ts text;
  reservation uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('daylight_chat_send', 0));
  delete from public.daylight_chat_messages where created_at < now() - interval '30 days';
  select * into prior from public.daylight_chat_messages where owner_hash=p_owner and client_id=p_client;
  if found and prior.slack_ts is not null then
    return jsonb_build_object('status', case when prior.body=p_body then 'delivered' else 'conflict' end);
  end if;
  if exists(select from public.daylight_chat_messages where owner_hash=p_owner
    and slack_ts is null and created_at > now()-interval '25 seconds') then
    return '{"status":"busy"}';
  end if;
  select thread_ts into root_ts from public.daylight_chat_messages where owner_hash=p_owner and slack_ts is not null limit 1;
  if (root_ts is null) <> p_first then return '{"status":"conflict"}'; end if;
  if (select count(*) from public.daylight_chat_messages where network_hash=p_network and created_at > now()-interval '1 minute') >= 12
    or (p_first and (select count(*) from public.daylight_chat_messages where network_hash=p_network and thread_ts=slack_ts and created_at > now()-interval '1 hour') >= 8)
    or (select count(*) from public.daylight_chat_messages where sender='visitor' and created_at > now()-interval '1 minute') >= 50 then
    return '{"status":"limited"}';
  end if;
  delete from public.daylight_chat_messages where owner_hash=p_owner and slack_ts is null;
  insert into public.daylight_chat_messages(owner_hash,network_hash,client_id,sender,body,thread_ts)
    values(p_owner,p_network,p_client,'visitor',p_body,root_ts) returning id into reservation;
  return jsonb_build_object('status','send','id',reservation,'thread',root_ts);
end
$$;

-- Only a reply to a delivered root can be shown to a visitor. Slack retries use the same ts.
create function public.daylight_chat_reply(p_thread text, p_ts text, p_body text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.daylight_chat_messages(owner_hash,sender,body,thread_ts,slack_ts)
    select owner_hash,'operator',p_body,p_thread,p_ts from public.daylight_chat_messages
    where slack_ts=p_thread and thread_ts=p_thread and sender='visitor'
      and created_at > now() - interval '30 days'
    on conflict (slack_ts) do nothing;
$$;
revoke execute on function public.daylight_chat_reserve(text,text,uuid,text,boolean), public.daylight_chat_reply(text,text,text) from public, anon, authenticated;
grant execute on function public.daylight_chat_reserve(text,text,uuid,text,boolean), public.daylight_chat_reply(text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
