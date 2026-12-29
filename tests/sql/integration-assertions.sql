begin;
insert into auth.users values ('00000000-0000-4000-8000-000000000001');
insert into public.systems(id,name) values ('00000000-0000-4000-8000-000000000002','fixture');
insert into public.environments(id,name,system_id) values ('00000000-0000-4000-8000-000000000003','fixture','00000000-0000-4000-8000-000000000002');
set local role service_role;
select public.az_admin_integration_save('n8n',null,'00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003',null,'00000000-0000-4000-8000-000000000001',null);
do $$
begin
  if not exists(select 1 from public.az_admin_integration_settings where target_id='n8n') then raise exception 'missing settings'; end if;
  begin
    perform public.az_admin_integration_save('n8n',null,null,null,null,null,null);
    raise exception 'stale write succeeded';
  exception when serialization_failure then null; end;
  begin
    perform public.az_admin_integration_save('elevenlabs',null,null,'00000000-0000-4000-8000-000000000003',null,null,null);
    raise exception 'invalid env succeeded';
  exception when check_violation then null; end;
  begin
    perform public.az_admin_integration_save('webhook:00000000-0000-4000-8000-000000000009',null,null,null,null,null,null);
    raise exception 'unknown webhook succeeded';
  exception when no_data_found then null; end;
end $$;
insert into public.az_admin_integration_checks(target_id,state,http_status,duration_ms,checked_at)
values('n8n','healthy',200,1,clock_timestamp());
do $$ begin
  if not exists(select 1 from public.az_admin_integration_checks where target_id='n8n') then raise exception 'missing check'; end if;
  begin
    insert into public.az_admin_integration_checks(target_id,state,duration_ms,checked_at)
    values('arbitrary-url','healthy',1,clock_timestamp());
    raise exception 'invalid target accepted';
  exception when check_violation then null; end;
end $$;
reset role;
do $$ begin
  if has_table_privilege('authenticated','public.az_admin_integration_checks','SELECT') or has_table_privilege('anon','public.az_admin_integration_checks','INSERT') or has_table_privilege('authenticated','public.az_admin_integration_settings','SELECT') or has_function_privilege('anon','public.az_admin_integration_save(text,uuid,uuid,uuid,uuid,uuid,timestamptz)','EXECUTE') then raise exception 'public access'; end if;
end $$;
rollback;
