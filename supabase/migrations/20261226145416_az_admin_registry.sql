-- Additive registry migration; preserve all existing records and policies.
create table public.az_admin_servers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  provider text not null check (length(btrim(provider)) between 1 and 160),
  region text,
  hostname text,
  source_ref text not null check (length(btrim(source_ref)) between 1 and 500),
  system_id uuid references public.systems(id) on delete set null,
  environment_id uuid references public.environments(id) on delete set null,
  application_id uuid references public.sso_apps(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  status public.lifecycle_status not null default 'unknown',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index az_admin_servers_name_unique on public.az_admin_servers(lower(btrim(name)));
alter table public.az_admin_servers enable row level security;
revoke all on public.az_admin_servers from public, anon, authenticated;
grant select, insert, update on public.az_admin_servers to service_role;

-- Only the authenticated registry Edge Function calls this invoker RPC.
-- Serialize registry writes per table, check duplicates and use optimistic concurrency.
create function public.az_admin_registry_write(
  p_resource text, p_id uuid, p_fields jsonb, p_expected_updated_at timestamptz
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  tbl text;
  allowed text[];
  cols text;
  vals text;
  result_id uuid;
  existing jsonb;
  parent_id uuid;
  env_id uuid;
  env_parent uuid;
  duplicate_found boolean;
  current_name text;
begin
  case p_resource
    when 'services' then tbl := 'systems'; allowed := array['name','code','description','status','criticality'];
    when 'projects' then tbl := 'projects'; allowed := array['name','slug','description','status'];
    when 'servers' then tbl := 'az_admin_servers'; allowed := array['name','provider','region','hostname','source_ref','system_id','environment_id','application_id','project_id','status'];
    when 'databases' then tbl := 'databases'; allowed := array['name','code','engine','version','system_id','environment_id','status'];
    when 'environments' then tbl := 'environments'; allowed := array['name','code','kind','region','system_id','status'];
    when 'data-sources' then tbl := 'data_sources'; allowed := array['name','code','kind','region','system_id','status'];
    else raise exception using errcode='22023', message='unknown registry resource';
  end case;
  if jsonb_typeof(p_fields) is distinct from 'object' or p_fields = '{}'::jsonb or
    exists(select 1 from jsonb_object_keys(p_fields) k where not (k = any(allowed))) then
    raise exception using errcode='22023', message='invalid fields';
  end if;
  perform pg_advisory_xact_lock(hashtext('az-admin-registry:' || tbl));
  if p_id is not null then
    execute format('select to_jsonb(t) from public.%I t where id=$1 for update',tbl) into existing using p_id;
    if existing is null then raise exception using errcode='P0002', message='record not found'; end if;
    if p_expected_updated_at is null or (existing->>'updated_at')::timestamptz <> p_expected_updated_at then
      raise exception using errcode='40001', message='record changed';
    end if;
  else
    existing := '{}'::jsonb;
  end if;
  current_name := btrim(coalesce(p_fields->>'name', existing->>'name',''));
  if length(current_name) not between 1 and 160 then raise exception using errcode='22023', message='invalid name'; end if;
  if p_fields ? 'name' then p_fields := jsonb_set(p_fields,'{name}',to_jsonb(current_name)); end if;
  if p_resource in ('databases','environments','data-sources','servers') then
    parent_id := (case when p_fields ? 'system_id' then p_fields->>'system_id' else existing->>'system_id' end)::uuid;
    if p_resource='environments' and p_id is not null and parent_id is distinct from (existing->>'system_id')::uuid then
      raise exception using errcode='22023', message='environment parent is immutable';
    end if;
  end if;
  if p_resource in ('databases','servers') then
    env_id := (case when p_fields ? 'environment_id' then p_fields->>'environment_id' else existing->>'environment_id' end)::uuid;
    if env_id is not null then
      select system_id into env_parent from public.environments where id=env_id for share;
      if not found or parent_id is null or env_parent is distinct from parent_id then
        raise exception using errcode='23503', message='environment must belong to selected system';
      end if;
    end if;
  end if;
  if p_resource in ('databases','environments','data-sources') then
    execute format('select exists(select 1 from public.%I where lower(btrim(name))=lower($1) and system_id is not distinct from $2 and id is distinct from $3)',tbl)
      into duplicate_found using current_name,parent_id,p_id;
  else
    execute format('select exists(select 1 from public.%I where lower(btrim(name))=lower($1) and id is distinct from $2)',tbl)
      into duplicate_found using current_name,p_id;
  end if;
  if duplicate_found then raise exception using errcode='23505', message='duplicate registry name'; end if;
  if p_resource='projects' and p_id is null then
    -- projects is a public portfolio table; new registry records are always drafts.
    if coalesce(p_fields->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
      raise exception using errcode='22023', message='project slug required';
    end if;
    p_fields := p_fields || '{"is_published":false}'::jsonb;
  end if;
  p_fields := p_fields || jsonb_build_object('updated_at',clock_timestamp());
  select string_agg(format('%I',k),', ' order by k), string_agg(format('x.%I',k),', ' order by k)
    into cols,vals from jsonb_object_keys(p_fields) k;
  if p_id is null then
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I,$1) x returning id',tbl,cols,vals,tbl)
      into result_id using p_fields;
  else
    execute format('update public.%I set (%s) = (select %s from jsonb_populate_record(null::public.%I,$1) x) where id=$2 returning id',tbl,cols,vals,tbl)
      into result_id using p_fields,p_id;
  end if;
  return result_id;
end;
$$;
revoke all on function public.az_admin_registry_write(text,uuid,jsonb,timestamptz) from public, anon, authenticated;
grant execute on function public.az_admin_registry_write(text,uuid,jsonb,timestamptz) to service_role;
