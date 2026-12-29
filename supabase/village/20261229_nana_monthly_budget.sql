begin;
alter table village_private.cafe_ai_config alter column monthly_micro set default 30000000;
update village_private.cafe_ai_config set monthly_micro = 30000000 where singleton;
commit;
