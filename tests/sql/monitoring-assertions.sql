do $$
begin
 if has_table_privilege('authenticated','public.az_admin_monitor_checks','SELECT') or has_table_privilege('anon','public.az_admin_monitor_incidents','SELECT') or has_function_privilege('authenticated','public.az_admin_monitor_record(jsonb)','EXECUTE') then
  raise exception 'monitoring grants exposed';
 end if;
end $$;
set role service_role;
do $$
declare t timestamptz:=clock_timestamp()-interval '1 minute'; n int;
begin
 perform public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','n8n','state','unavailable','http_status',503,'duration_ms',10,'checked_at',t)));
 perform public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','n8n','state','unavailable','http_status',503,'duration_ms',11,'checked_at',t+interval '1 second')));
 select count(*) into n from public.az_admin_monitor_incidents where target_id='n8n' and closed_at is null and observations=2;
 if n<>1 then raise exception 'dedup failed'; end if;
 perform public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','n8n','state','access_required','http_status',401,'duration_ms',12,'checked_at',t+interval '2 seconds')));
 if not exists(select 1 from public.az_admin_monitor_incidents where target_id='n8n' and closed_at is null and last_state='access_required') then raise exception 'auth misclassified as recovery'; end if;
 n:=public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','n8n','state','healthy','http_status',200,'duration_ms',10,'checked_at',t+interval '1 second')));
 if n<>0 then raise exception 'stale write accepted'; end if;
 perform public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','n8n','state','healthy','http_status',200,'duration_ms',10,'checked_at',t+interval '3 seconds')));
 if exists(select 1 from public.az_admin_monitor_incidents where target_id='n8n' and closed_at is null) then raise exception 'recovery did not close'; end if;
 perform public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','n8n','state','unavailable','http_status',503,'duration_ms',10,'checked_at',t+interval '4 seconds')));
 select count(*) into n from public.az_admin_monitor_incidents where target_id='n8n';
 if n<>2 then raise exception 'new incident lost'; end if;
 begin
  perform public.az_admin_monitor_record(jsonb_build_array(jsonb_build_object('target_id','forged','state','healthy','duration_ms',1,'checked_at',t)));
  raise exception 'forged target accepted';
 exception when check_violation then null;
 end;
end $$;
reset role;
