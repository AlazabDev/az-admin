-- Additive administrative metadata only. Never mutate legacy integration configs.
create table public.az_admin_integration_settings (
  target_id text primary key check (target_id ~ '^(n8n|elevenlabs|mcp-gateway|wai-mcp|infisical|integration:[0-9a-f-]{36}|webhook:[0-9a-f-]{36})$'),
  application_id uuid references public.sso_apps(id) on delete restrict,
  system_id uuid references public.systems(id) on delete restrict,
  environment_id uuid references public.environments(id) on delete restrict,
  project_id uuid references public.projects(id) on delete restrict,
  owner_id uuid references auth.users(id) on delete restrict,
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.az_admin_integration_settings enable row level security;
revoke all on public.az_admin_integration_settings from public, anon, authenticated;
grant select, insert, update on public.az_admin_integration_settings to service_role;

create function public.az_admin_integration_save(
  p_target text, p_application uuid, p_system uuid, p_environment uuid,
  p_project uuid, p_owner uuid, p_expected timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
declare actual timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_target, 0));
  if p_target like 'integration:%' then
    if not exists(select 1 from public.integrations where id = substring(p_target from 13)::uuid) then
      raise exception 'unknown integration' using errcode='P0002';
    end if;
  elsif p_target like 'webhook:%' then
    if not exists(select 1 from public.webhook_endpoints where id = substring(p_target from 9)::uuid) then
      raise exception 'unknown webhook' using errcode='P0002';
    end if;
  elsif p_target not in ('n8n','elevenlabs','mcp-gateway','wai-mcp','infisical') then
    raise exception 'unknown target' using errcode='22023';
  end if;
  if p_environment is not null and (p_system is null or not exists(
    select 1 from public.environments where id=p_environment and system_id=p_system
  )) then raise exception 'inconsistent environment' using errcode='23514'; end if;
  select updated_at into actual from public.az_admin_integration_settings where target_id=p_target;
  if actual is distinct from p_expected then raise exception 'stale edit' using errcode='40001'; end if;
  insert into public.az_admin_integration_settings(target_id,application_id,system_id,environment_id,project_id,owner_id)
  values(p_target,p_application,p_system,p_environment,p_project,p_owner)
  on conflict(target_id) do update set application_id=excluded.application_id,system_id=excluded.system_id,
    environment_id=excluded.environment_id,project_id=excluded.project_id,owner_id=excluded.owner_id,updated_at=clock_timestamp();
end;
$$;
revoke all on function public.az_admin_integration_save(text,uuid,uuid,uuid,uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.az_admin_integration_save(text,uuid,uuid,uuid,uuid,uuid,timestamptz) to service_role;

-- Only verified Edge probes may append observations. Never store results supplied by clients.
create table public.az_admin_integration_checks (
  id bigint generated always as identity primary key,
  target_id text not null check (target_id in ('n8n','elevenlabs','mcp-gateway','wai-mcp','infisical')),
  state text not null check (state in ('healthy','reachable','access_required','not_configured','unavailable','rate_limited','redirected','invalid_response')),
  http_status integer check (http_status between 100 and 599),
  duration_ms integer not null check (duration_ms >= 0),
  checked_at timestamptz not null
);
create index az_admin_integration_checks_target_time on public.az_admin_integration_checks(target_id,checked_at desc);
alter table public.az_admin_integration_checks enable row level security;
revoke all on public.az_admin_integration_checks from public,anon,authenticated;
grant select,insert on public.az_admin_integration_checks to service_role;
grant usage,select on sequence public.az_admin_integration_checks_id_seq to service_role;
