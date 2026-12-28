begin;
insert into public.azabot_agents values('00000000-0000-4000-8000-000000000001');
insert into public.systems(id,name) values('00000000-0000-4000-8000-000000000002','fixture');
insert into public.environments(id,name,system_id) values('00000000-0000-4000-8000-000000000003','fixture','00000000-0000-4000-8000-000000000002');
set local role service_role;
select public.az_admin_ai_link_save('azabot','00000000-0000-4000-8000-000000000001',null,'00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003',null,'ollama','fixture-model',null);
do $$ begin
  if not exists(select 1 from public.az_admin_ai_agent_links where source='azabot' and model_id='fixture-model') then raise exception 'missing assignment';end if;
  begin
    perform public.az_admin_ai_link_save('azabot','00000000-0000-4000-8000-000000000001',null,null,null,null,null,null,null);
    raise exception 'stale write';
  exception when serialization_failure then null;end;
  begin
    perform public.az_admin_ai_link_save('eleven-primary','fixture',null,null,'00000000-0000-4000-8000-000000000003',null,null,null,null);
    raise exception 'invalid environment';
  exception when check_violation then null;end;
  begin
    perform public.az_admin_ai_link_save('azabot','00000000-0000-4000-8000-000000000009',null,null,null,null,null,null,null);
    raise exception 'unknown agent';
  exception when invalid_parameter_value then null;end;
end $$;
reset role;
do $$ begin
  if has_table_privilege('anon','public.az_admin_ai_agent_links','SELECT') or has_table_privilege('authenticated','public.az_admin_ai_agent_links','INSERT') or has_function_privilege('authenticated','public.az_admin_ai_link_save(text,text,uuid,uuid,uuid,uuid,text,text,timestamptz)','EXECUTE') then raise exception 'public access';end if;
end $$;
rollback;
