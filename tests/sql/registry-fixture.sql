-- Disposable PostgreSQL fixture: structural subset of live alazab-db, never run in production.
create role anon;
create role authenticated;
create role service_role bypassrls;
create type public.lifecycle_status as enum ('active','inactive','maintenance','deprecated','archived','unknown');
create type public.health_status as enum ('healthy','warning','critical','unknown');
create type public.criticality_level as enum ('critical','high','medium','low','unknown');
create type public.environment_kind as enum ('production','staging','development','testing','sandbox','dr','other');
create type public.datasource_kind as enum ('api','file_store','object_storage','queue','cache','warehouse','vector_store','spreadsheet','other');
create table public.systems(id uuid primary key default gen_random_uuid(),name text not null,code text,description text,status lifecycle_status not null default 'unknown',health health_status not null default 'unknown',criticality criticality_level not null default 'unknown',updated_at timestamptz not null default now());
create table public.projects(id uuid primary key default gen_random_uuid(),name text not null,slug text unique,description text,status text default 'جديد',is_published boolean not null default true,updated_at timestamptz not null default now());
create table public.sso_apps(id uuid primary key default gen_random_uuid(),slug text unique,name_ar text,name_en text,base_url text,is_active boolean,updated_at timestamptz default now());
create table public.environments(id uuid primary key default gen_random_uuid(),name text not null,code text,kind environment_kind not null default 'other',region text,system_id uuid references systems(id) on delete set null,status lifecycle_status not null default 'unknown',health health_status not null default 'unknown',updated_at timestamptz not null default now());
create table public.databases(id uuid primary key default gen_random_uuid(),name text not null,code text,engine text not null default 'Other',version text,system_id uuid references systems(id) on delete set null,environment_id uuid references environments(id) on delete set null,status lifecycle_status not null default 'unknown',health health_status not null default 'unknown',updated_at timestamptz not null default now());
create table public.data_sources(id uuid primary key default gen_random_uuid(),name text not null,code text,kind datasource_kind not null default 'other',region text,system_id uuid references systems(id) on delete set null,status lifecycle_status not null default 'unknown',health health_status not null default 'unknown',updated_at timestamptz not null default now());
grant select,insert,update on all tables in schema public to service_role;
