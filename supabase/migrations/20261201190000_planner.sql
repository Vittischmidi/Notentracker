create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.classes (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 80),
 invite_code uuid not null unique default gen_random_uuid()
);
create table public.memberships (
 user_id uuid not null references auth.users on delete cascade,
 class_id uuid not null references public.classes on delete cascade,
 primary key(user_id,class_id)
);
create index memberships_by_class on public.memberships(class_id);
create table public.entries (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 class_id uuid references public.classes on delete cascade,
 kind text not null check(kind in ('lesson','exam','event')),
 subject text not null check(length(trim(subject)) between 1 and 80),
 title text not null check(length(trim(title)) between 1 and 140),
 room text not null default '' check(length(room)<=80),
 weekday smallint,
 event_date date,
 starts time not null, ends time not null check(ends>starts),
 revision integer not null default 1,
 check((kind='lesson' and weekday is not null and weekday between 1 and 7 and event_date is null)
 or (kind in ('exam','event') and weekday is null and event_date is not null))
);
create index entries_by_class on public.entries(class_id);
create index entries_by_owner on public.entries(owner_id);
create table public.grades (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 subject text not null check(length(trim(subject)) between 1 and 80),
 title text not null check(length(trim(title)) between 1 and 140),
 taken date not null, semester text not null check(length(trim(semester)) between 1 and 40),
 weight numeric(6,3) not null check(weight>0),
 direct_grade numeric check(direct_grade between 1 and 6),
 points numeric, max_points numeric,
 grade numeric generated always as (coalesce(direct_grade,1+5*points/nullif(max_points,0))) stored,
 check((direct_grade is not null and points is null and max_points is null) or
 (direct_grade is null and points is not null and max_points is not null and max_points>0 and points between 0 and max_points))
);
create index grades_by_owner on public.grades(owner_id);
alter table public.classes enable row level security;
alter table public.memberships enable row level security;
alter table public.entries enable row level security;
alter table public.grades enable row level security;
revoke all on public.classes,public.memberships,public.entries,public.grades from anon,authenticated,public;
grant select on public.classes,public.memberships,public.entries,public.grades to authenticated;
grant insert(class_id,kind,subject,title,room,weekday,event_date,starts,ends),update(subject,title,room,weekday,event_date,starts,ends),delete on public.entries to authenticated;
grant insert(subject,title,taken,semester,weight,direct_grade,points,max_points),delete on public.grades to authenticated;
grant delete on public.memberships to authenticated;
create policy my_memberships on public.memberships for select to authenticated using(user_id=(select auth.uid()));
create policy leave_class on public.memberships for delete to authenticated using(user_id=(select auth.uid()));
create policy my_classes on public.classes for select to authenticated using(id in (select class_id from public.memberships));
create policy visible_entries on public.entries for select to authenticated using(
 (class_id is null and owner_id=(select auth.uid())) or class_id in (select class_id from public.memberships)
);
create policy add_entries on public.entries for insert to authenticated with check(owner_id=(select auth.uid()) and
 (class_id is null or class_id in (select class_id from public.memberships)));
create policy edit_entries on public.entries for update to authenticated using(
 (class_id is null and owner_id=(select auth.uid())) or class_id in (select class_id from public.memberships))
 with check((class_id is null and owner_id=(select auth.uid())) or class_id in (select class_id from public.memberships));
create policy remove_entries on public.entries for delete to authenticated using(
 (class_id is null and owner_id=(select auth.uid())) or class_id in (select class_id from public.memberships));
create policy my_grades on public.grades for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create function private.bump_revision() returns trigger language plpgsql set search_path='' as $$
begin new.revision:=old.revision+1;return new;end $$;
create trigger bump_revision before update on public.entries for each row execute function private.bump_revision();
create function private.create_class(class_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid; uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Anmeldung erforderlich'; end if;
 insert into public.classes(name) values(trim(class_name)) returning id into cid;
 insert into public.memberships values(uid,cid);return cid;
end $$;
create function private.join_class(code uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid; uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Anmeldung erforderlich'; end if;
 select id into cid from public.classes where invite_code=code;
 if cid is null then raise exception 'Ungültiger Klassencode'; end if;
 insert into public.memberships values(uid,cid) on conflict do nothing;return cid;
end $$;
create function public.create_class(class_name text) returns uuid language sql security invoker set search_path='' as $$select private.create_class(class_name)$$;
create function public.join_class(code uuid) returns uuid language sql security invoker set search_path='' as $$select private.join_class(code)$$;
revoke all on function private.create_class(text),private.join_class(uuid),public.create_class(text),public.join_class(uuid) from public,anon;
grant execute on function private.create_class(text),private.join_class(uuid),public.create_class(text),public.join_class(uuid) to authenticated;
