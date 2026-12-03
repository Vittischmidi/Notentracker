-- Run as the database administrator. Every fixture is rolled back.
begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$declare c jsonb; begin
 c:=public.planner_action('create',null,'{"name":"Permission test","display_name":"Editor","plan":{"categories":[{"id":"s","name":"Math","color":"#32725c"}],"lessons":[],"appointments":[],"cancellations":[],"periods":[],"semesters":[],"overrides":[]}}');
 perform set_config('test.class_id',c->>'id',true);
 perform set_config('test.class_code',c->>'invite_code',true);
 if (select count(*) from public.planner_classes where id=(c->>'id')::uuid)<>1 then raise exception 'Owner cannot read'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$declare cid uuid:=current_setting('test.class_id')::uuid; p jsonb; blocked boolean:=false; begin
 perform public.planner_action('join',null,jsonb_build_object('code',current_setting('test.class_code'),'display_name','Viewer'));
 if (select role from public.planner_members where class_id=cid)<>'viewer' then raise exception 'Join escalated'; end if;
 select plan into p from public.planner_classes where id=cid;
 begin perform public.planner_action('save',cid,jsonb_build_object('revision',1,'plan',jsonb_set(p,'{lessons}','[{"id":"unauthorized"}]'))); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Viewer changed structure'; end if;
 blocked:=false;
 begin perform public.planner_action('members',cid); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Viewer read member management'; end if;
 perform public.planner_action('save',cid,jsonb_build_object('revision',1,'plan',jsonb_set(p,'{appointments}','[{"id":"exam","kind":"exam","categoryId":"s","title":"Test","date":"2026-12-01","start":"08:00","end":"08:45","teacher":"","room":"","notes":""}]')));
 blocked:=false;
 begin perform public.planner_action('save',cid,jsonb_build_object('revision',1,'plan',p)); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Stale update succeeded'; end if;
 blocked:=false;
 begin perform public.planner_action('save',cid,jsonb_build_object('revision',2,'plan',p)); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Viewer removed exam'; end if;
 blocked:=false;
 begin perform public.planner_action('role',cid,jsonb_build_object('user_id','00000000-0000-4000-8000-000000000002','role','editor')); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Viewer self promoted'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$declare blocked boolean:=false; begin
 if exists(select 1 from public.planner_classes where id=current_setting('test.class_id')::uuid) then raise exception 'Outsider read class'; end if;
 begin perform public.planner_action('save',current_setting('test.class_id')::uuid,'{}'); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Outsider wrote class'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select public.planner_action('role',current_setting('test.class_id')::uuid,'{"user_id":"00000000-0000-4000-8000-000000000002","role":"editor"}');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$declare cid uuid:=current_setting('test.class_id')::uuid; p jsonb; begin
 select plan into p from public.planner_classes where id=cid;
 perform public.planner_action('save',cid,jsonb_build_object('revision',2,'plan',jsonb_set(p,'{periods}','[{"id":"holiday","title":"Holiday","kind":"holiday","start":"2026-12-01","end":"2026-12-01"}]')));
 if jsonb_array_length(public.planner_action('members',cid)->'members')<>2 then raise exception 'Editor roster failed'; end if;
end $$;
rollback;
select 'All permission assertions passed; fixtures rolled back' as result;
