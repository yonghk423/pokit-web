-- No raw requests or generated documents. Only the Next.js server can access events.
create table public.pokit_workspace_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('generation','feedback')),
  mode text not null check (mode in ('sample','ai','template','imported','shared')),
  duration_ms integer,
  rating smallint check (rating between 1 and 5),
  role text,
  comment text
);
create index pokit_workspace_time on public.pokit_workspace_events (created_at desc);
alter table public.pokit_workspace_events enable row level security;
revoke all on public.pokit_workspace_events from anon, authenticated;
grant select, insert on public.pokit_workspace_events to service_role;

create table public.pokit_workspace_quota (
  day date primary key,
  requests integer not null
);
alter table public.pokit_workspace_quota enable row level security;
revoke all on public.pokit_workspace_quota from anon, authenticated;
grant insert, update, select on public.pokit_workspace_quota to service_role;
create function public.pokit_reserve_generation(daily_limit integer)
returns boolean language sql security invoker set search_path = '' as $$
  with reserved as (
    insert into public.pokit_workspace_quota as q (day, requests)
    select (now() at time zone 'UTC')::date, 1 where daily_limit > 0
    on conflict (day) do update set requests = q.requests + 1
    where q.requests < daily_limit returning 1
  ) select exists (select 1 from reserved);
$$;
revoke execute on function public.pokit_reserve_generation(integer) from public, anon, authenticated;
grant execute on function public.pokit_reserve_generation(integer) to service_role;

-- An n8n retry job can recover notifications without reading any feedback body.
alter table public.pokit_workspace_events
  add column slack_due_at timestamptz,
  add column slack_attempts smallint not null default 0;
create index pokit_workspace_pending on public.pokit_workspace_events (slack_due_at)
  where slack_due_at is not null;
grant update (slack_due_at, slack_attempts) on public.pokit_workspace_events to service_role;

create function public.pokit_claim_notification()
returns table(id uuid, rating smallint, role text, mode text)
language sql security invoker set search_path = '' as $$
  with pending as (
    select e.id from public.pokit_workspace_events e
    where e.kind = 'feedback' and e.slack_due_at <= now() and e.slack_attempts < 5
    order by e.slack_due_at limit 1 for update skip locked
  )
  update public.pokit_workspace_events as event
    set slack_attempts = event.slack_attempts + 1,
        slack_due_at = now() + interval '5 minutes' * (event.slack_attempts + 1)
  from pending where event.id = pending.id
  returning event.id, event.rating, event.role, event.mode;
$$;
revoke execute on function public.pokit_claim_notification() from public, anon, authenticated;
grant execute on function public.pokit_claim_notification() to service_role;
