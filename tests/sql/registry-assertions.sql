-- Disposable fixture assertions. The transaction is rolled back.
begin;
set local role service_role;
do $$
declare
  sys1 uuid; sys2 uuid; env1 uuid; db1 uuid; server1 uuid; prj1 uuid; current_version timestamptz;
begin
  sys1 := public.az_admin_registry_write('services',null,'{"name":"Fixture System A"}',null);
  sys2 := public.az_admin_registry_write('services',null,'{"name":"Fixture System B"}',null);
  env1 := public.az_admin_registry_write('environments',null,jsonb_build_object('name','Fixture environment','system_id',sys1),null);
  db1 := public.az_admin_registry_write('databases',null,jsonb_build_object('name','Fixture PostgreSQL','system_id',sys1,'environment_id',env1),null);
  assert (select engine='Other' and health='unknown' from public.databases where id=db1), 'defaults preserved';
  server1 := public.az_admin_registry_write('servers',null,jsonb_build_object('name','Fixture server','provider','fixture','source_ref','test fixture','system_id',sys1,'environment_id',env1),null);
  prj1 := public.az_admin_registry_write('projects',null,'{"name":"Fixture Project","slug":"fixture-project"}',null);
  assert (select not is_published from public.projects where id=prj1), 'project draft';
  assert (select relrowsecurity from pg_class where oid='public.az_admin_servers'::regclass), 'server RLS';
  assert not has_table_privilege('anon','public.az_admin_servers','SELECT'), 'anon no server access';
  assert not has_function_privilege('authenticated','public.az_admin_registry_write(text,uuid,jsonb,timestamptz)','EXECUTE'), 'authenticated no write RPC';
  begin
    perform public.az_admin_registry_write('services',null,'{"name":" fixture system a "}',null);
    raise exception 'duplicate unexpectedly accepted';
  exception when unique_violation then null; end;
  begin
    perform public.az_admin_registry_write('databases',null,jsonb_build_object('name','Mismatch','system_id',sys2,'environment_id',env1),null);
    raise exception 'mismatched relationship unexpectedly accepted';
  exception when foreign_key_violation then null; end;
  begin
    perform public.az_admin_registry_write('services',sys1,'{"name":"Changed"}','2000-01-01');
    raise exception 'stale write unexpectedly accepted';
  exception when serialization_failure then null; end;
  select updated_at into current_version from public.systems where id=sys1;
  perform public.az_admin_registry_write('services',sys1,'{"description":"Updated fixture"}',current_version);
  assert (select description='Updated fixture' and name='Fixture System A' from public.systems where id=sys1), 'partial update preserves name';
  begin
    perform public.az_admin_registry_write('projects',prj1,'{"is_published":true}',now());
    raise exception 'protected field unexpectedly accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.az_admin_registry_write('applications',null,'{"name":"x"}',null);
    raise exception 'SSO mutation unexpectedly accepted';
  exception when invalid_parameter_value then null; end;
  select updated_at into current_version from public.environments where id=env1;
  begin
    perform public.az_admin_registry_write('environments',env1,jsonb_build_object('system_id',sys2),current_version);
    raise exception 'environment reassignment unexpectedly accepted';
  exception when invalid_parameter_value then null; end;
end;
$$;
rollback;
