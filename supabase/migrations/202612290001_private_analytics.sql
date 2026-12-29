begin;
create table public.pokit_analytics (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.pokit_analytics enable row level security;
revoke all on public.pokit_analytics from public, anon, authenticated;
grant select, insert, update on public.pokit_analytics to service_role;

-- A bounded lease prevents overlapping manual and scheduled requests.
create function public.pokit_analytics_claim(owner_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  with claimed as (
    insert into public.pokit_analytics as a (id, payload)
      values ('lease', to_jsonb(owner_id))
    on conflict (id) do update set payload=excluded.payload, updated_at=now()
      where a.updated_at < now() - interval '2 minutes'
    returning 1
  ) select exists (select 1 from claimed);
$$;
revoke execute on function public.pokit_analytics_claim(uuid) from public, anon, authenticated;
grant execute on function public.pokit_analytics_claim(uuid) to service_role;
commit;
