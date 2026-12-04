-- Esquema de referencia para las funciones de autenticación y sincronización de Assemblai.
-- Revísalo contra la base existente antes de aplicarlo; CREATE TABLE IF NOT EXISTS no modifica tablas preexistentes.
create extension if not exists pgcrypto;

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  password_salt text not null,
  session_code text not null unique,
  created_at timestamptz not null default now()
);

alter table public.app_users alter column password_hash type text using password_hash::text;
alter table public.app_users add column if not exists password_salt text;
alter table public.app_users add column if not exists session_code text;
alter table public.app_users add column if not exists created_at timestamptz not null default now();
create unique index if not exists app_users_username_unique on public.app_users (username);
create unique index if not exists app_users_session_code_unique on public.app_users (session_code) where session_code is not null;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id text not null unique,
  username text not null,
  user_id uuid,
  session_code text,
  name text not null,
  type text not null default 'Vivienda nueva',
  location text not null default '',
  area numeric not null default 0,
  area_unit text not null default 'm²',
  scope text not null default '',
  start_date date,
  estimated_end_date date,
  client_name text not null default '',
  contractor_name text not null default '',
  director_name text not null default '',
  crew integer not null default 0,
  hours numeric not null default 0,
  currency text not null default 'USD',
  labor_rate numeric not null default 0,
  budget numeric not null default 0,
  is_sample boolean not null default false,
  personnel jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects add column if not exists estimated_end_date date;
alter table public.projects add column if not exists client_name text not null default '';
alter table public.projects add column if not exists contractor_name text not null default '';
alter table public.projects add column if not exists director_name text not null default '';
alter table public.projects add column if not exists personnel jsonb not null default '[]'::jsonb;

create table if not exists public.project_activities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  qty numeric not null default 0,
  unit text not null default 'unid.',
  rate numeric not null default 0,
  done numeric not null default 0
);

create table if not exists public.project_materials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  qty numeric not null default 0,
  unit text not null default 'unid.',
  price numeric not null default 0,
  stock numeric not null default 0
);

create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  report_date date not null default current_date,
  task_name text not null default 'Jornada de obra',
  qty numeric not null default 0,
  unit text not null default '',
  people integer not null default 0,
  hours numeric not null default 0,
  cost numeric not null default 0,
  cost_breakdown jsonb not null default '{}'::jsonb,
  notes text not null default '',
  consumed jsonb not null default '{}'::jsonb
);

alter table public.daily_reports add column if not exists cost_breakdown jsonb not null default '{}'::jsonb;

create index if not exists projects_username_updated_idx on public.projects (username, updated_at desc);
create index if not exists project_activities_project_idx on public.project_activities (project_id);
create index if not exists project_materials_project_idx on public.project_materials (project_id);
create index if not exists daily_reports_project_date_idx on public.daily_reports (project_id, report_date desc);

alter table public.app_users enable row level security;
alter table public.projects enable row level security;
alter table public.project_activities enable row level security;
alter table public.project_materials enable row level security;
alter table public.daily_reports enable row level security;

revoke all on public.app_users, public.projects, public.project_activities, public.project_materials, public.daily_reports from public, anon, authenticated;
grant all on public.app_users, public.projects, public.project_activities, public.project_materials, public.daily_reports to service_role;
