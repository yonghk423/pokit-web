begin;
alter table public.pokit_workspace_events
  add column review_target text check (char_length(review_target) between 1 and 96),
  add column review_status text check (review_status in ('received','reviewing','resolved'));
grant update (review_status) on public.pokit_workspace_events to service_role;
notify pgrst, 'reload schema';
commit;
