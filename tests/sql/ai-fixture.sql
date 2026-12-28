-- Disposable CI structural subset; never apply to real database.
create table public.azabot_agents(id uuid primary key);
grant select on public.azabot_agents to service_role;
