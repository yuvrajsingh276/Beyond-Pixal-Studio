begin;
insert into storage.buckets(id,name,public,file_size_limit) values ('production-files','production-files',false,25165824)
on conflict(id) do nothing;
do $$ begin
 if exists(select from storage.buckets where id='production-files' and public) then raise exception 'Bucket must be private'; end if;
end $$;
create policy production_private on storage.objects as restrictive for all to anon, authenticated
 using(bucket_id <> 'production-files') with check(bucket_id <> 'production-files');

create table public.production_revisions(
 owner text check(owner in ('Advit','Shuvashish')), project text, revision int, episode text not null,
 story_key text not null,bp_key text not null,doc jsonb not null, created_at timestamptz default now(),
 primary key(owner,project,revision));
create table public.production_assets(
 owner text,project text,sha256 text check(sha256 ~ '^[0-9a-f]{64}$'),object_path text unique not null,
 size int check(size between 1 and 25165824),primary key(owner,project,sha256));
create table public.production_designs(
 owner text,project text,character_id text,version int,design jsonb not null,refs jsonb not null,
 primary key(owner,project,character_id,version));
create table public.production_scenes(
 owner text,project text,revision int,scene_id text,details jsonb not null,
 primary key(owner,project,revision,scene_id),foreign key(owner,project,revision) references public.production_revisions);
create table public.production_shots(
 owner text,project text,revision int,scene_id text,shot_id text,details jsonb not null,
 primary key(owner,project,revision,shot_id),foreign key(owner,project,revision,scene_id) references public.production_scenes);
do $$ declare t text; begin
 foreach t in array array['production_revisions','production_assets','production_designs','production_scenes','production_shots'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert on public.%I to service_role',t);
 end loop;
end $$;

create table public.production_stages(id uuid primary key default gen_random_uuid(),owner text,project text,files jsonb,created_at timestamptz default now());
alter table public.production_stages enable row level security;
revoke all on public.production_stages from public,anon,authenticated;
grant select,insert,delete on public.production_stages to service_role;
create function public.commit_production(o text,d jsonb,r integer,s jsonb,b jsonb,files jsonb,os jsonb,ob jsonb)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare p text:=d->>'project_id'; ep text:=d->>'story_id'; lastrow production_revisions; x jsonb; refs_in jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(o||':'||p,0));
 if r<>(select coalesce(max(revision),0)+1 from production_revisions where owner=o and project=p)
 or s->>'createdBy' is distinct from o or b->>'createdBy' is distinct from o then raise exception 'Conflict'; end if;
 select * into lastrow from production_revisions where owner=o and project=p and episode=ep order by revision desc limit 1;
 if found then
 if lastrow.doc=d or lastrow.story_key<>s->>'id' or lastrow.bp_key<>b->>'id' or os is null or ob is null then raise exception 'Conflict'; end if;
 update stories set title=s->>'title',format=s->>'format',upload_date=(s->>'uploadDate')::date,
 completed=(s->>'isCompleted')::boolean,payload=s,updated_at=now() where id=lastrow.story_key and created_by=o and payload=os;
 if not found then raise exception 'Story conflict'; end if;
 update story_blueprints set title=b->>'title',format=b->>'format',payload=b,updated_at=now() where id=lastrow.bp_key and created_by=o and payload=ob;
 if not found then raise exception 'Blueprint conflict'; end if;
 else
 insert into stories(id,code,title,format,upload_date,created_by,completed,payload,updated_at)
 values(s->>'id',s->>'code',s->>'title',s->>'format',(s->>'uploadDate')::date,o,false,s,now());
 insert into story_blueprints(id,code,title,format,created_by,payload,updated_at)
 values(b->>'id',b->>'code',b->>'title',b->>'format',o,b,now());
 end if;
 insert into production_revisions(owner,project,revision,episode,story_key,bp_key,doc) values(o,p,r,ep,s->>'id',b->>'id',d);
 for x in select value from jsonb_array_elements(files) loop
 insert into production_assets values(o,p,x->>'sha256',x->>'path',(x->>'size')::int);
 end loop;
 for x in select value from jsonb_array_elements(d->'assets') loop
 if not exists(select from production_assets a where a.owner=o and a.project=p and a.sha256=x->>'sha256' and a.size=(x->>'size')::int)
 then raise exception 'Missing file'; end if;
 end loop;
 for x in select value from jsonb_array_elements(d->'characters') loop
 select coalesce(jsonb_agg(value order by value->>'path'),'[]') into refs_in from jsonb_array_elements(d->'assets') where value->>'target'=x->>'character_id';
 insert into production_designs values(o,p,x->>'character_id',(x->>'version')::int,x,refs_in) on conflict do nothing;
 if not exists(select from production_designs a where a.owner=o and a.project=p and a.character_id=x->>'character_id' and a.version=(x->>'version')::int and a.design=x and a.refs=refs_in)
 then raise exception 'Immutable design'; end if;
 end loop;
 for x in select value from jsonb_array_elements(d->'scenes') loop
 insert into production_scenes values(o,p,r,x->>'scene_id',x-'shots');
 insert into production_shots select o,p,r,x->>'scene_id',value->>'shot_id',value from jsonb_array_elements(x->'shots');
 end loop;
end $$;
revoke all on function public.commit_production from public,anon,authenticated;
grant execute on function public.commit_production to service_role;
commit;
