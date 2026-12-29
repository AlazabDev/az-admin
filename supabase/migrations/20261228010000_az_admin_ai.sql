-- Administrative assignments only; never update existing agents or providers.
create table public.az_admin_ai_agent_links (
  source text not null check (source in ('azabot','eleven-primary','eleven-art','eleven-uberfix')),
  agent_id text not null check (agent_id ~ '^[a-zA-Z0-9_.:@/+-]{1,200}$'),
  application_id uuid references public.sso_apps(id) on delete restrict,
  system_id uuid references public.systems(id) on delete restrict,
  environment_id uuid references public.environments(id) on delete restrict,
  project_id uuid references public.projects(id) on delete restrict,
  model_source text,
  model_id text,
  updated_at timestamptz not null default clock_timestamp(),
  primary key(source,agent_id),
  check ((model_source is null and model_id is null) or
    (model_source is not null and model_id is not null and model_source ~ '^[a-zA-Z0-9_.:@/+-]{1,200}$' and model_id ~ '^[a-zA-Z0-9_.:@/+-]{1,200}$'))
);
alter table public.az_admin_ai_agent_links enable row level security;
revoke all on public.az_admin_ai_agent_links from public,anon,authenticated;
grant select,insert,update on public.az_admin_ai_agent_links to service_role;
create function public.az_admin_ai_link_save(p_source text,p_agent_id text,p_application uuid,p_system uuid,p_environment uuid,p_project uuid,p_model_source text,p_model_id text,p_expected timestamptz)
returns void language plpgsql security invoker set search_path='' as $$
declare actual timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_source||':'||p_agent_id,0));
  if p_source='azabot' and not exists(select 1 from public.azabot_agents where id::text=p_agent_id) then
    raise exception 'unknown agent' using errcode='22023';
  end if;
  if p_environment is not null and (p_system is null or not exists(select 1 from public.environments where id=p_environment and system_id=p_system)) then
    raise exception 'inconsistent environment' using errcode='23514';
  end if;
  select updated_at into actual from public.az_admin_ai_agent_links where source=p_source and agent_id=p_agent_id;
  if actual is distinct from p_expected then raise exception 'stale edit' using errcode='40001'; end if;
  insert into public.az_admin_ai_agent_links(source,agent_id,application_id,system_id,environment_id,project_id,model_source,model_id)
  values(p_source,p_agent_id,p_application,p_system,p_environment,p_project,p_model_source,p_model_id)
  on conflict(source,agent_id) do update set application_id=excluded.application_id,system_id=excluded.system_id,environment_id=excluded.environment_id,project_id=excluded.project_id,model_source=excluded.model_source,model_id=excluded.model_id,updated_at=clock_timestamp();
end $$;
revoke all on function public.az_admin_ai_link_save(text,text,uuid,uuid,uuid,uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.az_admin_ai_link_save(text,text,uuid,uuid,uuid,uuid,text,text,timestamptz) to service_role;
