-- Apply atomically to the UUID schema or to the earlier short-code schema.
-- Keep every existing invitation and membership. Only create and rotate allocate codes.
begin;
create or replace function private.draw_planner_code() returns text
language plpgsql volatile set search_path='' as $$
declare candidate text:=''; b integer;
begin
 while length(candidate)<5 loop
   b:=get_byte(uuid_send(gen_random_uuid()),0);
   -- 234 is divisible by 26, so each retained byte maps uniformly to A–Z.
   if b<234 then candidate:=candidate || chr(65+b%26); end if;
 end loop;
 return candidate;
end $$;
revoke all on function private.draw_planner_code() from public,anon,authenticated;

create or replace function private.new_planner_code() returns text
language plpgsql volatile set search_path='' as $$
declare candidate text;
begin
 -- Hold allocation until commit; the unique index also covers concurrent writes.
 perform pg_advisory_xact_lock(723418945);
 for allocation in 1..64 loop
   candidate:=private.draw_planner_code();
   if not exists(select 1 from public.planner_classes where invite_code::text=candidate) then return candidate; end if;
 end loop;
 raise exception 'Zurzeit konnte kein Einladungscode vergeben werden. Bitte erneut versuchen.';
end $$;
revoke all on function private.new_planner_code() from public,anon,authenticated;
alter table public.planner_classes alter column invite_code drop default;
alter table public.planner_classes alter column invite_code type text using invite_code::text;
alter table public.planner_classes drop constraint if exists planner_invite_format;
alter table public.planner_classes alter column invite_code set default private.new_planner_code();
alter table public.planner_classes add constraint planner_invite_format check(invite_code collate "C" ~ '^([A-Z]{5}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$');
create unique index if not exists planner_invite_unique on public.planner_classes(invite_code);
create table if not exists private.planner_join_limits (
 user_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null,
 attempts integer not null
);
revoke all on private.planner_join_limits from public,anon,authenticated;
create or replace function private.planner_action(action text, cid uuid default null, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.planner_classes; member_role text; result jsonb; p jsonb; item jsonb; attempt_count integer; submitted text;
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
   -- Return failures instead of raising: failed attempts must remain committed.
   if nullif(trim(payload->>'display_name'),'') is null then return jsonb_build_object('error','Bitte einen Anzeigenamen eingeben.'); end if;
   insert into private.planner_join_limits(user_id,window_start,attempts) values(uid,clock_timestamp(),1)
   on conflict(user_id) do update set
     attempts=case when private.planner_join_limits.window_start < clock_timestamp()-interval '15 minutes' then 1 else least(private.planner_join_limits.attempts,5)+1 end,
     window_start=case when private.planner_join_limits.window_start < clock_timestamp()-interval '15 minutes' then clock_timestamp() else private.planner_join_limits.window_start end
   returning planner_join_limits.attempts into attempt_count;
   if attempt_count>5 then return jsonb_build_object('error','Zu viele Beitrittsversuche. Bitte in 15 Minuten erneut versuchen.'); end if;
   submitted:=regexp_replace(payload->>'code','^[[:space:]]+|[[:space:]]+$','','g');
   if submitted collate "C" ~ '^[A-Za-z]{5}$' then
     submitted:=upper(submitted collate "C");
   else
     submitted:=lower(submitted collate "C");
   end if;
   select * into c from public.planner_classes where invite_code=submitted for update;
   if c.id is null then return jsonb_build_object('error','Ungültiger Klassencode.'); end if;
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
   update public.planner_classes set invite_code=private.new_planner_code() where id=cid;
   return '{}'::jsonb;
 elsif action='leave' then
   if c.owner_id=uid then raise exception 'Die erstellende Person muss in der Klasse bleiben'; end if;
   delete from public.planner_members where class_id=cid and user_id=uid;
   return '{}'::jsonb;
 end if;
 raise exception 'Unbekannte Aktion';
end $$;
commit;
