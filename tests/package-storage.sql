-- Only run inside the disposable CI stack.
create table public.studio_users(username text primary key,password_hash text);
insert into public.studio_users values ('Advit',null);
create table public.stories(id text primary key,code text,title text,format text,upload_date date,created_by text,completed boolean,payload jsonb,updated_at timestamptz);
create table public.story_blueprints(like public.stories including all);
grant all on public.studio_users,public.stories,public.story_blueprints to service_role;
\i supabase/migrations/202612220001_packages.sql
notify pgrst, 'reload schema';
