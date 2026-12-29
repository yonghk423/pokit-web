begin;
alter table village_private.cafe_ai_config
  drop constraint cafe_ai_config_daily_check,
  add constraint cafe_ai_config_daily_check check (daily between 0 and 20),
  alter column daily set default 20;
update village_private.cafe_ai_config set daily = 20 where daily = 10;
commit;
