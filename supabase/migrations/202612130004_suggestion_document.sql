begin;
alter table public.pokit_workspace_events add column suggestion_document text
 check(suggestion_document is null or (share_suggestion and char_length(suggestion_document) between 1 and 1800));
create function public.pokit_claim_notification_v3()
returns table(id uuid, rating smallint, role text, mode text, review_target text, suggestion text, document text)
language sql security invoker set search_path = '' as $$
  select n.*, case when n.suggestion is not null then e.suggestion_document end
  from public.pokit_claim_notification_v2() n
  join public.pokit_workspace_events e on e.id=n.id;
$$;
revoke execute on function public.pokit_claim_notification_v3() from public, anon, authenticated;
grant execute on function public.pokit_claim_notification_v3() to service_role;
notify pgrst, 'reload schema';
commit;
