-- Send only the context consumed by the model on reserve. Read and write operations keep full turns.
begin;
create or replace function public.village_cafe_ai(
  proof text, session_digest text, view_id uuid, csrf_digest text, operation text, data jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  cfg village_private.cafe_ai_config;
  actor uuid;
  record_row village_private.cafe_ai;
  local_day date := (now() at time zone 'Asia/Seoul')::date;
  cycle date := date_trunc('month', local_day - 18)::date + 18;
  daily_id bytea;
  reservation uuid;
  selected_model text;
  item jsonb;
begin
  select * into cfg from village_private.cafe_ai_config
    where verifier=sha256(convert_to(proof,'UTF8'));
  if not found or operation not in ('read','reserve','finish','preference','clear') then return null; end if;
  select s.owner_id into actor from village_private.sessions s
    join village_private.profiles p on p.owner_id=s.owner_id
    where s.digest=decode(session_digest,'hex') and $4 is not null
      and s.csrf_digest=decode($4,'hex') and s.document_id=view_id
      and s.expires_at>clock_timestamp() and village_private.signed_in(s.owner_id,s.login_session);
  if actor is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('cafe/'||actor::text,0));
  insert into village_private.cafe_ai(reader) values(actor) on conflict do nothing;
  if operation='clear' then
    update village_private.cafe_ai set history='[]',generation=gen_random_uuid() where reader=actor;
  elsif operation='preference' then
    update village_private.cafe_ai set preference=data->>'text' where reader=actor;
  end if;
  select * into record_row from village_private.cafe_ai where reader=actor;
  -- Apply retention before taking the four latest turns. Preserve the full
  -- ten-turn history with book cards for all other operations.
  select coalesce(jsonb_agg(
      case when operation='reserve' then jsonb_build_object('question',e->'question','answer',e->'answer')
           else e end order by pos),'[]') into record_row.history
    from (
      select e,pos from jsonb_array_elements(record_row.history) with ordinality as t(e,pos)
      where (e->>'at')::timestamptz>now()-interval '30 days'
      order by pos desc limit case when operation='reserve' then 4 end
    ) recent;
  daily_id:=sha256(convert_to(actor::text||local_day::text||proof,'UTF8'));
  if operation='reserve' then
    if not cfg.enabled or not exists(select from village_private.policy where mode='on')
      or exists(select from village_private.restrictions where owner_id=actor and (writing or nickname))
      then return jsonb_build_object('error','disabled'); end if;
    -- Serialize the spend check + reservation across all Vercel instances.
    perform pg_advisory_xact_lock(7103,29);
    if (select count(*) from village_private.cafe_meter where account_day=daily_id and micro>0)>=cfg.daily or
       (select coalesce(sum(micro),0) from village_private.cafe_meter where period=cycle)+25000>cfg.monthly_micro
       then return jsonb_build_object('error','limit'); end if;
    if exists(select from village_private.cafe_meter where account_day=daily_id and not settled and started>now()-interval '70 seconds')
       then return jsonb_build_object('error','busy'); end if;
    selected_model := case when data->'greeting' = 'true'::jsonb
        and record_row.history = '[]'::jsonb and record_row.preference = ''
      then 'gpt-5.4-nano' else data->>'model' end;
    insert into village_private.cafe_meter(account_day,period,model)
      values(daily_id,cycle,selected_model) returning id into reservation;
    return jsonb_build_object('history',record_row.history,'preference',record_row.preference,
      'generation',record_row.generation,'reservation',reservation,'model',selected_model);
  elsif operation='finish' then
    update village_private.cafe_meter set settled=true,micro=(data->>'micro')::integer
      where id=(data->>'reservation')::uuid and not settled and (data->>'micro')::integer>=0
      and account_day in (daily_id,sha256(convert_to(actor::text||(local_day-1)::text||proof,'UTF8')));
    if not found then return null; end if;
    if data ? 'item' and record_row.generation=(data->>'generation')::uuid then
      item:=(data->'item')||jsonb_build_object('at',now());
      update village_private.cafe_ai set history=(case when jsonb_array_length(record_row.history)>=10
        then record_row.history-0 else record_row.history end)||jsonb_build_array(item) where reader=actor;
    end if;
    return jsonb_build_object('ok',true);
  end if;
  return jsonb_build_object('history',record_row.history,'preference',record_row.preference,
    'generation',record_row.generation,'reservation',reservation);
end $$;
revoke all on function public.village_cafe_ai(text,text,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.village_cafe_ai(text,text,uuid,text,text,jsonb) to anon;
notify pgrst,'reload schema';
commit;
