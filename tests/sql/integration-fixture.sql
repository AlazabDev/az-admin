-- Only for the isolated CI fixture.
create schema if not exists auth;
create table auth.users(id uuid primary key);
create table public.integrations(id uuid primary key,project_id uuid,type text,is_active boolean,config jsonb,created_at timestamptz);
create table public.webhook_endpoints(id uuid primary key,project_id uuid,url text,events jsonb,is_active boolean,created_at timestamptz);
grant select on public.integrations,public.webhook_endpoints to service_role;
