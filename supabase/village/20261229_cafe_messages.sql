-- Daylight only. Provision the hash of the web server's public-chat proof separately.
begin;
create table village_private.cafe_chat_config(
  singleton boolean primary key default true check(singleton), verifier bytea not null
);
create table village_private.cafe_messages(
  id bigint generated always as identity primary key,
  author uuid not null references village_private.profiles(owner_id) on delete cascade,
  request_id uuid not null,
  sent_at timestamptz not null default clock_timestamp(),
  body text check(length(body) between 1 and 300),
  pose smallint not null check(pose between 0 and 5),
  label text, unique(author,request_id)
);
create index on village_private.cafe_messages(author,sent_at);
create index on village_private.cafe_messages(sent_at);
alter table village_private.cafe_chat_config enable row level security;
alter table village_private.cafe_messages enable row level security;
revoke all on village_private.cafe_chat_config,village_private.cafe_messages from public,anon,authenticated;

create function public.village_cafe_messages(
  proof text, session_hash text, document uuid, csrf_hash text, operation text, data jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  display_name text;
  other_reader uuid;
  current_mode text;
  recent jsonb;
  client_id uuid;
  notify_room boolean := false;
begin
  if not exists(select from village_private.cafe_chat_config where verifier=sha256(convert_to(proof,'UTF8')))
     or operation is null or operation not in ('list','send','remove','block') then return null; end if;
  select mode into current_mode from village_private.policy;
  if current_mode is null or current_mode='off' then return jsonb_build_object('error','disabled'); end if;
  if session_hash is not null or document is not null or csrf_hash is not null then
    select s.owner_id,p.nickname into actor,display_name
      from village_private.sessions s left join village_private.profiles p on p.owner_id=s.owner_id
      where s.digest=decode(session_hash,'hex') and s.document_id=document
        and s.csrf_digest=decode(csrf_hash,'hex') and s.expires_at>clock_timestamp()
        and village_private.signed_in(s.owner_id,s.login_session);
    if actor is null then return null; end if;
  end if;
  if operation<>'list' and actor is null then return null; end if;
  if operation='send' then
    if current_mode<>'on' or nullif(display_name,'') is null or
       exists(select from village_private.restrictions where owner_id=actor and (writing or nickname))
       then return jsonb_build_object('error','disabled'); end if;
    perform pg_advisory_xact_lock(hashtextextended('public-chat/'||actor::text,0));
    client_id:=(data->>'request')::uuid;
    if not exists(select from village_private.cafe_messages where author=actor and request_id=client_id) then
      if exists(select from village_private.cafe_messages where author=actor and sent_at>now()-interval '2 seconds')
         or (select count(*) from village_private.cafe_messages where author=actor and sent_at>now()-interval '1 minute')>=20
         then return jsonb_build_object('error','slow'); end if;
      insert into village_private.cafe_messages(author,request_id,body,pose,label)
        values(actor,client_id,data->>'text',(data->>'pose')::smallint,
          case when data->>'share'='true' then display_name end);
      notify_room:=true;
    end if;
  elsif operation='remove' then
    -- Keep a tombstone for rate limiting and retry deduplication, without text or name.
    update village_private.cafe_messages set body=null,label=null
      where author=actor and id=(data->>'id')::bigint and body is not null;
    notify_room:=found;
  elsif operation='block' then
    select author into other_reader from village_private.cafe_messages
      where id=(data->>'id')::bigint and author<>actor and body is not null
        and sent_at>now()-interval '24 hours';
    if other_reader is not null then
      insert into village_private.blocks(owner_id,blocked_id) values(actor,other_reader) on conflict do nothing;
    end if;
  end if;
  if notify_room then
    -- Never put author info or chat text on the public WebSocket.
    perform realtime.send('{}'::jsonb,'messages','village:cafe:v1',false);
  end if;
  select coalesce(jsonb_agg(item order by seq),'[]'::jsonb) into recent from (
    select m.id as seq,jsonb_build_object(
      'id',m.id::text,'sent',m.sent_at,'text',m.body,'pose',m.pose,'mine',coalesce(m.author=actor,false),
      'name',case when m.label=p.nickname then m.label end,
      'guest',upper(substr(encode(sha256(convert_to(proof||m.author::text||
        (m.sent_at at time zone 'Asia/Seoul')::date::text,'UTF8')),'hex'),1,4))
    ) as item
    from village_private.cafe_messages m
    join village_private.profiles p on p.owner_id=m.author
    where m.body is not null and m.sent_at>now()-interval '24 hours'
      and not exists(select from village_private.blocks b where b.owner_id=actor and b.blocked_id=m.author)
      and not exists(select from village_private.restrictions r where r.owner_id=m.author and (r.writing or r.nickname))
    order by m.id desc limit 50
  ) entries;
  return jsonb_build_object('messages',recent);
end $$;
revoke all on function public.village_cafe_messages(text,text,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.village_cafe_messages(text,text,uuid,text,text,jsonb) to anon;
select cron.schedule('village-public-chat-expire','*/15 * * * *',$job$
  delete from village_private.cafe_messages where sent_at <= now()-interval '24 hours';
$job$);
notify pgrst,'reload schema';
commit;
