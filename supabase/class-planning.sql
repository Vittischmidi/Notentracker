-- Shared plans never contain private appointments, grades or preferences.
create table public.planner_classes (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 60),
 owner_id uuid not null references auth.users(id),
 invite_code uuid not null default gen_random_uuid(),
 plan jsonb not null,
 revision integer not null default 1
);
create table public.planner_members (
 class_id uuid not null references public.planner_classes(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 60),
 role text not null default 'viewer' check(role in ('viewer','editor')),
 primary key(class_id,user_id)
);
create index planner_members_user on public.planner_members(user_id);
alter table public.planner_classes enable row level security;
alter table public.planner_members enable row level security;
revoke all on public.planner_classes, public.planner_members from public, anon, authenticated;
grant select(id,name,owner_id,plan,revision) on public.planner_classes to authenticated;
grant select on public.planner_members to authenticated;
create policy own_membership on public.planner_members for select to authenticated using(user_id=(select auth.uid()));
create policy joined_plan on public.planner_classes for select to authenticated using(id in(select class_id from public.planner_members where user_id=(select auth.uid())));

create function private.planner_action(action text, cid uuid default null, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.planner_classes; member_role text; result jsonb; p jsonb; item jsonb;
begin
 if uid is null then raise exception 'Anmeldung erforderlich'; end if;
 if action='create' then
   p:=payload->'plan';
   if p is null or p - array['categories','lessons','appointments','cancellations','periods','semesters','overrides'] <> '{}'::jsonb then raise exception 'Ungültiger Klassenplan'; end if;
   insert into public.planner_classes(name,owner_id,plan) values(trim(payload->>'name'),uid,p) returning * into c;
   insert into public.planner_members values(c.id,uid,trim(payload->>'display_name'),'editor');
   return to_jsonb(c);
 end if;
 if action='join' then
   select * into c from public.planner_classes where invite_code=(payload->>'code')::uuid for update;
   if c.id is null then raise exception 'Ungültiger Klassencode'; end if;
   insert into public.planner_members values(c.id,uid,trim(payload->>'display_name'),'viewer') on conflict do nothing;
   return jsonb_build_object('id',c.id);
 end if;
 select * into c from public.planner_classes where id=cid for update;
 select role into member_role from public.planner_members where class_id=cid and user_id=uid;
 if c.id is null or member_role is null then raise exception 'Kein Zugriff auf diese Klasse'; end if;
 if action='save' then
   if c.revision is distinct from (payload->>'revision')::integer then raise exception 'Der Klassenplan wurde inzwischen geändert. Bitte aktualisieren und erneut versuchen.'; end if;
   p:=payload->'plan';
   if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>2000000 or p - array['categories','lessons','appointments','cancellations','periods','semesters','overrides'] <> '{}'::jsonb then raise exception 'Ungültiger Klassenplan'; end if;
   foreach result in array array[p->'categories',p->'lessons',p->'appointments',p->'cancellations',p->'periods',p->'semesters',p->'overrides'] loop
     if result is null or jsonb_typeof(result)<>'array' then raise exception 'Ungültige Listen'; end if;
   end loop;
   if member_role='viewer' then
     if p - array['appointments','cancellations'] <> c.plan - array['appointments','cancellations'] then raise exception 'Nur Editoren dürfen die Grundstruktur ändern'; end if;
     if not ((p->'appointments') @> (c.plan->'appointments')) or not ((p->'cancellations') @> (c.plan->'cancellations')) then raise exception 'Zuschauer dürfen nur ergänzen'; end if;
     for item in select value from jsonb_array_elements(p->'appointments') loop
       if not ((c.plan->'appointments') @> jsonb_build_array(item)) and item->>'kind' is distinct from 'exam' then raise exception 'Zuschauer dürfen nur Prüfungen ergänzen'; end if;
     end loop;
   end if;
   update public.planner_classes set plan=p,revision=revision+1 where id=cid returning * into c;
   return to_jsonb(c) - 'invite_code';
 elsif action='members' then
   if member_role<>'editor' then raise exception 'Editorrechte erforderlich'; end if;
   select coalesce(jsonb_agg(to_jsonb(m)),'[]') into result from public.planner_members m where class_id=cid;
   return jsonb_build_object('members',result,'code',c.invite_code);
 elsif action='role' then
   if member_role<>'editor' then raise exception 'Editorrechte erforderlich'; end if;
   if (payload->>'user_id')::uuid=c.owner_id then raise exception 'Die erstellende Person bleibt Editor'; end if;
   update public.planner_members set role=payload->>'role' where class_id=cid and user_id=(payload->>'user_id')::uuid;
   return '{}'::jsonb;
 elsif action='rotate' then
   if member_role<>'editor' then raise exception 'Editorrechte erforderlich'; end if;
   update public.planner_classes set invite_code=gen_random_uuid() where id=cid;
   return '{}'::jsonb;
 elsif action='leave' then
   if c.owner_id=uid then raise exception 'Die erstellende Person muss in der Klasse bleiben'; end if;
   delete from public.planner_members where class_id=cid and user_id=uid;
   return '{}'::jsonb;
 end if;
 raise exception 'Unbekannte Aktion';
end $$;
create function public.planner_action(action text, cid uuid default null, payload jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select private.planner_action(action,cid,payload)$$;
revoke all on function private.planner_action(text,uuid,jsonb),public.planner_action(text,uuid,jsonb) from public,anon;
grant execute on function private.planner_action(text,uuid,jsonb),public.planner_action(text,uuid,jsonb) to authenticated;
