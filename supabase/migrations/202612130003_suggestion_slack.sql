begin;
alter table public.pokit_workspace_events
  add column share_suggestion boolean not null default false
  check (not share_suggestion or (kind='feedback' and rating is null and mode='shared' and review_target is not null and comment is not null));

-- Keep the original lease and retry semantics. Only disclosed suggestions carry text.
create function public.pokit_claim_notification_v2()
returns table(id uuid, rating smallint, role text, mode text, review_target text, suggestion text)
language sql security invoker set search_path = '' as $$
  select n.id, n.rating, n.role, n.mode, e.review_target,
    case when e.share_suggestion and n.rating is null then e.comment end
  from public.pokit_claim_notification() n
  join public.pokit_workspace_events e on e.id=n.id;
$$;
revoke execute on function public.pokit_claim_notification_v2() from public, anon, authenticated;
grant execute on function public.pokit_claim_notification_v2() to service_role;
notify pgrst, 'reload schema';
commit;
