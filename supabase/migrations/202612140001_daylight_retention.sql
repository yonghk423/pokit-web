begin;
create extension if not exists pg_cron;

create or replace function public.daylight_chat_reserve(
  p_owner text, p_network text, p_client uuid, p_body text, p_first boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  prior public.daylight_chat_messages;
  root_ts text;
  reservation uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('daylight_chat_send', 0));
  delete from public.daylight_chat_messages where owner_hash=p_owner and created_at <= now() - interval '7 days';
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

-- Keep an active thread reachable even after its first message has expired.
create index if not exists daylight_chat_thread on public.daylight_chat_messages(thread_ts, created_at);
create or replace function public.daylight_chat_reply(p_thread text, p_ts text, p_body text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.daylight_chat_messages(owner_hash,sender,body,thread_ts,slack_ts)
    select owner_hash,'operator',p_body,p_thread,p_ts from public.daylight_chat_messages
    where thread_ts=p_thread and slack_ts is not null
      and created_at > now() - interval '7 days'
    order by created_at desc limit 1
    on conflict (slack_ts) do nothing;
$$;

-- Avoid re-sending the entire thread on idle polls.
create or replace function public.daylight_chat_history_if_changed(p_owner text, p_latest uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with recent as (
    select id,sender,body,created_at,slack_ts from public.daylight_chat_messages
    where owner_hash=p_owner and slack_ts is not null and created_at > now()-interval '7 days'
    order by slack_ts desc limit 100
  )
  select case when (select id from recent order by slack_ts desc limit 1) = p_latest
    then '{"unchanged":true}'::jsonb
    else jsonb_build_object('messages',coalesce(
      (select jsonb_agg(to_jsonb(r)-'slack_ts' order by slack_ts) from recent r), '[]'::jsonb))
    end;
$$;
revoke execute on function public.daylight_chat_history_if_changed(text,uuid) from public,anon,authenticated;
grant execute on function public.daylight_chat_history_if_changed(text,uuid) to service_role;

select cron.schedule('daylight-chat-retention', '17 * * * *',
  $job$delete from public.daylight_chat_messages where created_at <= now()-interval '7 days'$job$);
notify pgrst, 'reload schema';
commit;
