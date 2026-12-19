-- Phase 7 RLS, admin workflow, status transition, anonymity, and storage policy tests
-- Paste into the Supabase Dashboard SQL Editor and run.
-- Wrapped in BEGIN ... ROLLBACK so no test data persists.

begin;

-- Setup throwaway users:
-- A = admin, B = active member 1, D = active member 2, C = outsider
do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_d uuid := gen_random_uuid();
  v_c uuid := gen_random_uuid();
begin
  perform set_config('test.user_a', v_a::text, true);
  perform set_config('test.user_b', v_b::text, true);
  perform set_config('test.user_d', v_d::text, true);
  perform set_config('test.user_c', v_c::text, true);

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p7-a-' || v_a || '@example.invalid', '{"full_name":"Admin A"}'::jsonb, now(), now()),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p7-b-' || v_b || '@example.invalid', '{"full_name":"Member B"}'::jsonb, now(), now()),
    (v_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p7-d-' || v_d || '@example.invalid', '{"full_name":"Member D"}'::jsonb, now(), now()),
    (v_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p7-c-' || v_c || '@example.invalid', '{"full_name":"Outsider C"}'::jsonb, now(), now());

  perform set_config('test.b_email', 'p7-b-' || v_b || '@example.invalid', true);
end $$;

set local role authenticated;

-- Admin A creates two communities; B and D join the main one; B creates 3 posts (1 anon)
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_cid uuid;
  v_other_cid uuid;
  v_code text;
  v_anon_post uuid;
  v_resolve_post uuid;
  v_reject_post uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  v_cid := public.create_community('Phase 7 Main Community', 'Admin workflow test community');
  v_other_cid := public.create_community('Phase 7 Other Community', 'Cross-community test community');
  select ci.code into v_code from public.community_invites ci where ci.community_id = v_cid;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  v_anon_post := public.create_post(v_cid, 'Anonymous report about flickering corridor lights.', 'security', null, true);
  v_resolve_post := public.create_post(v_cid, 'Burst pipe outside Block A needs urgent repair.', 'water_power', v_cid::text || '/posts/' || gen_random_uuid()::text || '.jpg', false);
  v_reject_post := public.create_post(v_cid, 'Duplicate test post that will be rejected by admin.', 'general', null, false);

  perform set_config('test.cid', v_cid::text, true);
  perform set_config('test.other_cid', v_other_cid::text, true);
  perform set_config('test.anon_post', v_anon_post::text, true);
  perform set_config('test.resolve_post', v_resolve_post::text, true);
  perform set_config('test.reject_post', v_reject_post::text, true);
end $$;

-- a) get_admin_queue and get_admin_post reveal real author name & email for anon post to A,
--    and raise errors for B, D, and C
-- b) B and D still see author_name NULL via get_feed
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_c text := current_setting('test.user_c');
  v_b_email text := current_setting('test.b_email');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_anon_post uuid := current_setting('test.anon_post')::uuid;
  v_name text;
  v_email text;
  v_failed boolean;
  v_role text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  select q.author_name, q.author_email into v_name, v_email
  from public.get_admin_queue(v_cid, 'open', 20, 0) q where q.id = v_anon_post;
  if v_name is distinct from 'Member B' or v_email is distinct from v_b_email then
    raise exception 'get_admin_queue did not return real author to admin A: % / %', v_name, v_email;
  end if;

  select gp.author_name, gp.author_email into v_name, v_email
  from public.get_admin_post(v_anon_post) gp;
  if v_name is distinct from 'Member B' or v_email is distinct from v_b_email then
    raise exception 'get_admin_post did not return real author to admin A: % / %', v_name, v_email;
  end if;

  -- Non-admins B, D, C must be blocked from both RPCs
  foreach v_role in array array[v_b, v_d, v_c] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_role, 'role', 'authenticated')::text, true);

    v_failed := false;
    begin
      perform * from public.get_admin_queue(v_cid, 'open', 20, 0);
    exception when others then v_failed := true; end;
    if not v_failed then raise exception 'get_admin_queue must fail for non-admin'; end if;

    v_failed := false;
    begin
      perform * from public.get_admin_post(v_anon_post);
    exception when others then v_failed := true; end;
    if not v_failed then raise exception 'get_admin_post must fail for non-admin'; end if;
  end loop;

  -- Regression: B and D still see NULL author_name in get_feed
  foreach v_role in array array[v_b, v_d] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_role, 'role', 'authenticated')::text, true);
    select f.author_name into v_name
    from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_post;
    if v_name is not null then
      raise exception 'Anonymous author leaked in get_feed: %', v_name;
    end if;
  end loop;
end $$;

-- c) admin_update_post raises for B, D, C
-- d) transitions & no-op validation
-- e) rejecting requires a note
-- f) resolution photo validations
-- g) resolving sets resolved_at and creates a post_updates row
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_c text := current_setting('test.user_c');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_other_cid uuid := current_setting('test.other_cid')::uuid;
  v_anon_post uuid := current_setting('test.anon_post')::uuid;
  v_resolve_post uuid := current_setting('test.resolve_post')::uuid;
  v_reject_post uuid := current_setting('test.reject_post')::uuid;
  v_role text;
  v_failed boolean;
  v_update_id uuid;
  v_resolved_at timestamptz;
  v_res_path text := v_cid::text || '/resolutions/' || gen_random_uuid()::text || '.jpg';
begin
  -- c) Non-admins cannot update
  foreach v_role in array array[v_b, v_d, v_c] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_role, 'role', 'authenticated')::text, true);
    v_failed := false;
    begin
      perform public.admin_update_post(v_anon_post, 'under_review'::public.post_status, 'Unauthorized try', null, null, false);
    exception when others then v_failed := true; end;
    if not v_failed then raise exception 'admin_update_post must fail for non-admin'; end if;
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);

  -- d) No-op (same status, no note, no urgency change) must fail
  v_failed := false;
  begin
    perform public.admin_update_post(v_anon_post, 'pending'::public.post_status, null, null, null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected no-op pending -> pending to fail'; end if;

  -- Urgency-only change returns NULL and inserts NO update row
  v_update_id := public.admin_update_post(v_anon_post, 'pending'::public.post_status, null, null, 'high'::public.urgency_level, false);
  if v_update_id is not null then
    raise exception 'Expected NULL update id for urgency-only change, got %', v_update_id;
  end if;

  -- f) Resolution photo rejected on non-resolved status, wrong folder, or other community
  v_failed := false;
  begin
    perform public.admin_update_post(v_resolve_post, 'in_progress'::public.post_status, 'Working', v_res_path, null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected resolution photo with in_progress to fail'; end if;

  v_failed := false;
  begin
    perform public.admin_update_post(v_resolve_post, 'resolved'::public.post_status, 'Done', v_other_cid::text || '/resolutions/' || gen_random_uuid()::text || '.jpg', null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected cross-community resolution photo path to fail'; end if;

  v_failed := false;
  begin
    perform public.admin_update_post(v_resolve_post, 'resolved'::public.post_status, 'Done', v_cid::text || '/posts/' || gen_random_uuid()::text || '.jpg', null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected /posts/ resolution photo path to fail'; end if;

  -- e) Rejecting without a note fails; with a note succeeds
  v_failed := false;
  begin
    perform public.admin_update_post(v_reject_post, 'rejected'::public.post_status, '   ', null, null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected rejecting without note to fail'; end if;

  v_update_id := public.admin_update_post(v_reject_post, 'rejected'::public.post_status, 'Duplicate of an earlier report.', null, null, false);
  if v_update_id is null then raise exception 'Expected update id when rejecting with note'; end if;

  -- d) Illegal transition from final state (rejected -> resolved)
  v_failed := false;
  begin
    perform public.admin_update_post(v_reject_post, 'resolved'::public.post_status, 'Trying reopen', null, null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected rejected -> resolved to fail'; end if;

  -- Allowed transition + note + resolution photo
  perform public.admin_update_post(v_resolve_post, 'in_progress'::public.post_status, 'Plumber dispatched.', null, 'medium'::public.urgency_level, false);
  v_update_id := public.admin_update_post(v_resolve_post, 'resolved'::public.post_status, 'Pipe replaced and tested.', v_res_path, null, true);
  if v_update_id is null then raise exception 'Expected update id when resolving'; end if;

  -- g) Verify resolved_at is populated
  select p.resolved_at into v_resolved_at from public.posts p where p.id = v_resolve_post;
  if v_resolved_at is null then raise exception 'Expected resolved_at to be set after resolving'; end if;

  -- d) Illegal transition from final state (resolved -> in_progress)
  v_failed := false;
  begin
    perform public.admin_update_post(v_resolve_post, 'in_progress'::public.post_status, 'Reopen', null, null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected resolved -> in_progress to fail'; end if;
end $$;

-- h) B can read get_post_updates and get_community_updates; C cannot
-- i) Direct INSERT into post_updates or UPDATE of posts.status by member fails
-- Storage: member B cannot INSERT into /resolutions/
do $$
declare
  v_b text := current_setting('test.user_b');
  v_c text := current_setting('test.user_c');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_resolve_post uuid := current_setting('test.resolve_post')::uuid;
  v_count int;
  v_failed boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.get_post_updates(v_resolve_post);
  if v_count <> 2 then
    raise exception 'Expected member B to see 2 updates on resolve_post, got %', v_count;
  end if;

  select count(*) into v_count from public.get_community_updates(v_cid, 20, 0);
  if v_count <> 3 then
    raise exception 'Expected member B to see 3 community updates, got %', v_count;
  end if;

  -- Outsider C blocked
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    perform * from public.get_post_updates(v_resolve_post);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Outsider C must not read get_post_updates'; end if;

  v_failed := false;
  begin
    perform * from public.get_community_updates(v_cid, 20, 0);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Outsider C must not read get_community_updates'; end if;

  -- i) Direct INSERT into post_updates and UPDATE of posts.status by member B fail
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    insert into public.post_updates (post_id, community_id, admin_id, new_status, note)
    values (v_resolve_post, v_cid, v_b::uuid, 'resolved'::public.post_status, 'Fake update');
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Direct INSERT into post_updates must fail'; end if;

  v_failed := false;
  begin
    update public.posts set status = 'resolved'::public.post_status where id = current_setting('test.anon_post')::uuid;
    get diagnostics v_count = row_count;
  exception when others then v_failed := true; end;
  if not v_failed and v_count <> 0 then
    raise exception 'Direct UPDATE on posts.status by member succeeded and modified % row(s)', v_count;
  end if;

  -- Storage: member B cannot insert into /resolutions/
  v_failed := false;
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('post-photos', v_cid::text || '/resolutions/' || gen_random_uuid()::text || '.jpg', v_b::uuid);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Member B must NOT be able to insert into /resolutions/'; end if;

  raise notice 'ALL PHASE 7 TESTS PASSED';
end $$;

rollback;
