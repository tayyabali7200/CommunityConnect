-- Phase 8 RLS, member management, invite regeneration, stats, and spam deletion test script
-- Paste into the Supabase Dashboard SQL Editor and run.
-- Wrapped in BEGIN ... ROLLBACK so no test data persists.

begin;

-- Setup throwaway users:
-- A = admin, B = active member, D = active member, C = pending member, E = outsider
do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_d uuid := gen_random_uuid();
  v_c uuid := gen_random_uuid();
  v_e uuid := gen_random_uuid();
begin
  perform set_config('test.user_a', v_a::text, true);
  perform set_config('test.user_b', v_b::text, true);
  perform set_config('test.user_d', v_d::text, true);
  perform set_config('test.user_c', v_c::text, true);
  perform set_config('test.user_e', v_e::text, true);

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p8-a-' || v_a || '@example.invalid', '{"full_name":"Admin A"}'::jsonb, now(), now()),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p8-b-' || v_b || '@example.invalid', '{"full_name":"Member B"}'::jsonb, now(), now()),
    (v_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p8-d-' || v_d || '@example.invalid', '{"full_name":"Member D"}'::jsonb, now(), now()),
    (v_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p8-c-' || v_c || '@example.invalid', '{"full_name":"Pending C"}'::jsonb, now(), now()),
    (v_e, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p8-e-' || v_e || '@example.invalid', '{"full_name":"Outsider E"}'::jsonb, now(), now());
end $$;

set local role authenticated;

-- Setup community, members, and initial empty-stats check
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_c text := current_setting('test.user_c');
  v_e text := current_setting('test.user_e');
  v_cid uuid;
  v_code text;
  v_total int;
  v_resolved int;
  v_pct int;
  v_avg numeric;
  v_failed boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  v_cid := public.create_community('Phase 8 Management Community', 'Member & stats test');
  select ci.code into v_code from public.community_invites ci where ci.community_id = v_cid;
  perform set_config('test.cid', v_cid::text, true);
  perform set_config('test.old_code', v_code, true);

  -- e) Empty community stats => zeros and NULL avg
  select s.total_issues, s.resolved_count, s.resolved_percent, s.avg_resolution_hours
  into v_total, v_resolved, v_pct, v_avg
  from public.get_community_stats(v_cid) s;
  if v_total <> 0 or v_resolved <> 0 or v_pct <> 0 or v_avg is not null then
    raise exception 'Empty stats mismatch: % / % / % / %', v_total, v_resolved, v_pct, v_avg;
  end if;

  -- B and D join by code; C requests (pending)
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  perform public.request_to_join(v_cid);

  -- g) Member B cannot SELECT from community_invites
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  if (select count(*) from public.community_invites where community_id = v_cid) <> 0 then
    raise exception 'Member B must not read community_invites';
  end if;

  -- e) Outsider E cannot call get_community_stats
  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform * from public.get_community_stats(v_cid);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Outsider E must not read community stats'; end if;
end $$;

-- a) get_members works for A (pending first) and raises for B, C, E
-- b) approve_member turns C active; B raises; approving already active raises
-- c) remove_member removes B; A cannot remove A; B cannot remove D; B loses get_feed
do $$
declare
  v_a uuid := current_setting('test.user_a')::uuid;
  v_b uuid := current_setting('test.user_b')::uuid;
  v_d uuid := current_setting('test.user_d')::uuid;
  v_c uuid := current_setting('test.user_c')::uuid;
  v_e uuid := current_setting('test.user_e')::uuid;
  v_cid uuid := current_setting('test.cid')::uuid;
  v_first_uid uuid;
  v_count int;
  v_failed boolean;
  v_role uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.get_members(v_cid);
  if v_count <> 4 then raise exception 'Expected 4 members (incl pending C), got %', v_count; end if;

  select gm.user_id into v_first_uid from public.get_members(v_cid) gm limit 1;
  if v_first_uid <> v_c then raise exception 'Expected pending user C first in get_members'; end if;

  foreach v_role in array array[v_b, v_c, v_e] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_role::text, 'role', 'authenticated')::text, true);
    v_failed := false;
    begin
      perform * from public.get_members(v_cid);
    exception when others then v_failed := true; end;
    if not v_failed then raise exception 'get_members must fail for non-admin'; end if;
  end loop;

  -- b) approve_member by B fails
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform public.approve_member(v_cid, v_c);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Member B must not approve members'; end if;

  -- A approves C -> active; approving again fails
  perform set_config('request.jwt.claims', json_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  perform public.approve_member(v_cid, v_c);

  v_failed := false;
  begin
    perform public.approve_member(v_cid, v_c);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Approving already active member must fail'; end if;

  -- C can now call get_feed
  perform set_config('request.jwt.claims', json_build_object('sub', v_c::text, 'role', 'authenticated')::text, true);
  perform * from public.get_feed(v_cid, 'new', null, 20, 0);

  -- c) A cannot remove A; B cannot remove D
  perform set_config('request.jwt.claims', json_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform public.remove_member(v_cid, v_a);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Admin must not remove self'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform public.remove_member(v_cid, v_d);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Member B must not remove member D'; end if;

  -- A removes B -> B loses get_feed
  perform set_config('request.jwt.claims', json_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  perform public.remove_member(v_cid, v_b);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform * from public.get_feed(v_cid, 'new', null, 20, 0);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Removed member B must not call get_feed'; end if;
end $$;

-- d) admin_regenerate_invite_code: old fails, new works, only A can call
do $$
declare
  v_a text := current_setting('test.user_a');
  v_d text := current_setting('test.user_d');
  v_e text := current_setting('test.user_e');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_old_code text := current_setting('test.old_code');
  v_new_code text;
  v_failed boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform public.admin_regenerate_invite_code(v_cid);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Non-admin D must not regenerate invite code'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  v_new_code := public.admin_regenerate_invite_code(v_cid);
  if v_new_code = v_old_code then raise exception 'Regenerated code must differ from old code'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  -- After Phase 10 (0008_hardening), invalid invite codes return NULL (to preserve join_attempts)
  -- instead of raising an exception. Accept either NULL or an exception as failure.
  v_failed := false;
  begin
    if public.join_by_code(v_old_code) is null then
      v_failed := true;
    end if;
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Old invite code must fail after regeneration'; end if;

  perform public.join_by_code(v_new_code);
end $$;

-- e) Stats calculation on 4 posts (2 resolved at 2h and 4h => 50%, avg 3h)
-- f) admin_delete_post returns expected photo paths, cascades votes & updates; B/D cannot delete
reset role;
do $$
declare
  v_a uuid := current_setting('test.user_a')::uuid;
  v_d uuid := current_setting('test.user_d')::uuid;
  v_cid uuid := current_setting('test.cid')::uuid;
  v_p1 uuid;
  v_p2 uuid;
  v_p3 uuid;
  v_p4 uuid;
  v_before_path text := v_cid::text || '/posts/' || gen_random_uuid()::text || '.jpg';
  v_after_path text := v_cid::text || '/resolutions/' || gen_random_uuid()::text || '.jpg';
  v_total int;
  v_resolved int;
  v_pct int;
  v_avg numeric;
  v_paths text[];
  v_failed boolean;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_d::text, 'role', 'authenticated')::text, true);
  v_p1 := public.create_post(v_cid, 'Stats post one resolved after two hours.', 'general', v_before_path, false);
  v_p2 := public.create_post(v_cid, 'Stats post two resolved after four hours.', 'security', null, false);
  v_p3 := public.create_post(v_cid, 'Stats post three still pending for testing.', 'cleanliness', null, false);
  v_p4 := public.create_post(v_cid, 'Stats post four currently in progress here.', 'water_power', null, false);
  perform public.cast_vote(v_p1, 1::smallint);

  perform set_config('request.jwt.claims', json_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  perform public.admin_update_post(v_p1, 'resolved'::public.post_status, 'Fixed quickly.', v_after_path, null, false);
  perform public.admin_update_post(v_p2, 'resolved'::public.post_status, 'Fixed later.', null, null, false);
  perform public.admin_update_post(v_p4, 'in_progress'::public.post_status, 'Working on it.', null, null, false);

  -- Adjust timestamps as owner so resolution durations are exactly 2h and 4h
  reset role;
  update public.posts set created_at = now() - interval '2 hours', resolved_at = now() where id = v_p1;
  update public.posts set created_at = now() - interval '4 hours', resolved_at = now() where id = v_p2;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_d::text, 'role', 'authenticated')::text, true);
  select s.total_issues, s.resolved_count, s.resolved_percent, s.avg_resolution_hours
  into v_total, v_resolved, v_pct, v_avg
  from public.get_community_stats(v_cid) s;
  if v_total <> 4 or v_resolved <> 2 or v_pct <> 50 or round(v_avg, 2) <> 3.00 then
    raise exception 'Seeded stats mismatch: total=% resolved=% pct=% avg=%', v_total, v_resolved, v_pct, v_avg;
  end if;

  -- f) Member D cannot delete post
  v_failed := false;
  begin
    perform public.admin_delete_post(v_p1);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Member D must not delete post'; end if;

  -- Admin A deletes p1 => returns both before and after paths; cascades votes and updates
  perform set_config('request.jwt.claims', json_build_object('sub', v_a::text, 'role', 'authenticated')::text, true);
  v_paths := public.admin_delete_post(v_p1);
  if not (v_before_path = any(v_paths) and v_after_path = any(v_paths) and array_length(v_paths, 1) = 2) then
    raise exception 'admin_delete_post returned unexpected paths: %', v_paths;
  end if;

  reset role;
  if exists (select 1 from public.posts where id = v_p1) then raise exception 'Post p1 was not deleted'; end if;
  if exists (select 1 from public.votes where post_id = v_p1) then raise exception 'Votes for p1 were not cascaded'; end if;
  if exists (select 1 from public.post_updates where post_id = v_p1) then raise exception 'Updates for p1 were not cascaded'; end if;

  raise notice 'ALL PHASE 8 TESTS PASSED';
end $$;

rollback;
