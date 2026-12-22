create role anon;
create role authenticated;
create role service_role bypassrls;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int);
create table storage.objects(bucket_id text);
create table stories(id text primary key,code text,title text,format text,upload_date date,created_by text,completed boolean,payload jsonb,updated_at timestamptz);
create table story_blueprints(like stories including all);
grant all on stories,story_blueprints to service_role;
\i supabase/migrations/202612220001_packages.sql
set role service_role;
do $$ declare
d jsonb:='{"project_id":"OT","story_id":"EP","characters":[{"character_id":"A","version":1}],"scenes":[{"scene_id":"S","shots":[{"shot_id":"Q"}]}]}';
s jsonb:='{"createdBy":"Advit","id":"A","title":"Test","isCompleted":false}';
begin
begin
 perform commit_production('Advit',d,1,s,s,'[{"size":2}]',null,null,1);
 raise exception 'Expected quota refusal';
exception when others then if sqlerrm <> 'Storage full' then raise; end if; end;
assert not exists(select from production_revisions);
perform commit_production('Advit',d,1,s,s,'[]',null,null);
begin
 perform commit_production('Advit',d||'{"assets":[{"sha256":"missing"}]}'::jsonb,2,s,s,'[]',s,s);
 raise exception 'Expected failure';
exception when others then if sqlerrm <> 'Missing file' then raise; end if; end;
assert (select count(*) from production_revisions)=1;
assert (select count(*) from production_shots)=1;
assert not has_table_privilege('authenticated','production_assets','select');
assert not has_function_privilege('anon','public.commit_production(text,jsonb,integer,jsonb,jsonb,jsonb,jsonb,jsonb,bigint)','execute');
perform commit_production('Advit',d||'{"notes":"new"}'::jsonb,2,s,s,'[]',s,s);
assert (select count(*) from production_designs)=1;
end $$;
