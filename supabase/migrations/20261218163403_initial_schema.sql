-- Beyond Pixels Studio — Initial Supabase Schema (PostgreSQL + RLS)
-- Run this in Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. Studio Users (3 fixed team accounts: Yuvraj, Shuvashish, Advit)
create table if not exists public.studio_users (
  username text primary key,
  role text not null check (role in ('ADMIN', 'USER')),
  created_at timestamptz not null default now()
);

insert into public.studio_users (username, role)
values
  ('Yuvraj', 'ADMIN'),
  ('Shuvashish', 'USER'),
  ('Advit', 'USER')
on conflict (username) do nothing;

-- 2. Stories (Dashboard Calendar & Completed Videos)
create table if not exists public.stories (
  id text primary key,
  code text not null,
  title text not null,
  format text not null check (format in ('Short', 'Long-form')),
  upload_date text,
  created_by text not null references public.studio_users(username) on update cascade,
  completed boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stories_created_by on public.stories(created_by);
create index if not exists idx_stories_upload_date on public.stories(upload_date);

-- 3. Story Blueprints (New Story full narration, scenes, AI & publishing)
create table if not exists public.story_blueprints (
  id text primary key,
  code text not null,
  title text not null,
  format text not null check (format in ('Short', 'Long-form')),
  created_by text not null references public.studio_users(username) on update cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blueprints_created_by on public.story_blueprints(created_by);

-- 4. Workspace Activity Logs
create table if not exists public.activity_logs (
  id text primary key,
  actor text not null references public.studio_users(username) on update cascade,
  action text not null,
  entity_type text not null,
  entity_id text,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security (RLS)
alter table public.studio_users enable row level security;
alter table public.stories enable row level security;
alter table public.story_blueprints enable row level security;
alter table public.activity_logs enable row level security;

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Note: Server API routes (/api/studio/sync) use SUPABASE_SERVICE_ROLE_KEY
-- with cookie-based session verification to enforce:
--   * Yuvraj (ADMIN): can view and manage all team records
--   * Shuvashish / Advit (USER): can only read/write their own records
-- Direct anon access is denied by default when no permissive anon policy exists.
