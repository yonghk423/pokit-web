-- Preserve the original six pose numbers for existing messages and sessions.
begin;
set local lock_timeout = '3s';
alter table village_private.cafe_messages
  drop constraint cafe_messages_pose_check,
  add constraint cafe_messages_pose_check check (pose between 0 and 35);
commit;
