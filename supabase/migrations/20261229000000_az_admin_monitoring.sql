-- Additive, service-role-only operational records; no changes to existing source tables.
create table public.az_admin_monitor_checks (
  id bigint generated always as identity primary key,
  target_id text not null check (target_id in ('supcloud','n8n','nextcloud','ollama','mcp','cctv','elevenlabs','mcp-gateway','wai-mcp')),
  state text not null check (state in ('healthy','reachable','degraded','access_required','unavailable','invalid_response','rate_limited','not_configured','redirected')),
  http_status integer check (http_status between 100 and 599),
  duration_ms integer not null check (duration_ms >= 0 and duration_ms <= 120000),
  checked_at timestamptz not null,
  unique(target_id,checked_at)
);
create index az_admin_monitor_checks_recent on public.az_admin_monitor_checks(checked_at desc,id desc);
create table public.az_admin_monitor_incidents (
  id bigint generated always as identity primary key,
  target_id text not null check (target_id in ('supcloud','n8n','nextcloud','ollama','mcp','cctv','elevenlabs','mcp-gateway','wai-mcp')),
  initial_state text not null,
  last_state text not null,
  opened_at timestamptz not null,
  last_seen_at timestamptz not null,
  closed_at timestamptz,
  observations integer not null default 1 check(observations>0)
);
create unique index az_admin_monitor_one_open on public.az_admin_monitor_incidents(target_id) where closed_at is null;
create index az_admin_monitor_incidents_recent on public.az_admin_monitor_incidents(last_seen_at desc,id desc);
alter table public.az_admin_monitor_checks enable row level security;
alter table public.az_admin_monitor_incidents enable row level security;
revoke all on public.az_admin_monitor_checks,public.az_admin_monitor_incidents from public,anon,authenticated;
grant select,insert,update on public.az_admin_monitor_checks,public.az_admin_monitor_incidents to service_role;
grant usage,select on sequence public.az_admin_monitor_checks_id_seq,public.az_admin_monitor_incidents_id_seq to service_role;

create function public.az_admin_monitor_record(p_checks jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare r record; inserted integer:=0;
begin
  if jsonb_typeof(p_checks) is distinct from 'array' or jsonb_array_length(p_checks) not between 1 and 9 then
    raise exception 'invalid checks' using errcode='22023';
  end if;
  -- One lock for the batch: durable ordering and dedup across concurrent Edge isolates.
  perform pg_catalog.pg_advisory_xact_lock(783442071);
  for r in select * from jsonb_to_recordset(p_checks) as x(target_id text,state text,http_status integer,duration_ms integer,checked_at timestamptz)
  loop
    if r.checked_at is null or r.checked_at > clock_timestamp()+interval '1 minute' or r.checked_at < clock_timestamp()-interval '10 minutes' then
      raise exception 'invalid observation timestamp' using errcode='22023';
    end if;
    if exists(select 1 from public.az_admin_monitor_checks c where c.target_id=r.target_id and c.checked_at>=r.checked_at) then continue; end if;
    insert into public.az_admin_monitor_checks(target_id,state,http_status,duration_ms,checked_at)
      values(r.target_id,r.state,r.http_status,r.duration_ms,r.checked_at);
    inserted := inserted+1;
    if r.state in ('healthy','reachable') then
      update public.az_admin_monitor_incidents set closed_at=r.checked_at,last_seen_at=r.checked_at,last_state=r.state
        where target_id=r.target_id and closed_at is null;
    else
      insert into public.az_admin_monitor_incidents(target_id,initial_state,last_state,opened_at,last_seen_at)
        values(r.target_id,r.state,r.state,r.checked_at,r.checked_at)
      on conflict(target_id) where closed_at is null do update
        set last_state=excluded.last_state,last_seen_at=excluded.last_seen_at,observations=public.az_admin_monitor_incidents.observations+1;
    end if;
  end loop;
  return inserted;
end $$;
revoke all on function public.az_admin_monitor_record(jsonb) from public, anon, authenticated;
grant execute on function public.az_admin_monitor_record(jsonb) to service_role;
