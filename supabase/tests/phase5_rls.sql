-- Phase 5 RLS, anonymity guarantee, RPC, and validation test script
-- Paste into the Supabase Dashboard SQL Editor and run.
-- Wrapped in BEGIN ... ROLLBACK so no test data persists.

begin;

-- a) Prove public.posts has NO column whose name contains 'author' or 'user'
do $$
declare
  v_bad_cols text;
begin
  select string_agg(column_name, ', ')
  into v_bad_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'posts'
    and (column_name ilike '%author%' or column_name ilike '%user%');

  if v_bad_cols is not null then
    raise exception 'posts table must not contain author/user columns, found: %', v_bad_cols;
  end if;
end $$;

-- Setup throwaway users:
-- A = admin, B = active member 1, D = active member 2, C = outsider, E = pending member
do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_c uuid := gen_random_uuid();
  v_d uuid := gen_random_uuid();
  v_e uuid := gen_random_uuid();
begin
  perform set_config('test.user_a', v_a::text, true);
  perform set_config('test.user_b', v_b::text, true);
  perform set_config('test.user_c', v_c::text, true);
  perform set_config('test.user_d', v_d::text, true);
  perform set_config('test.user_e', v_e::text, true);

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p5-a-' || v_a || '@example.invalid', '{"full_name":"Admin A"}'::jsonb, now(), now()),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p5-b-' || v_b || '@example.invalid', '{"full_name":"Member B"}'::jsonb, now(), now()),
    (v_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p5-c-' || v_c || '@example.invalid', '{"full_name":"Outsider C"}'::jsonb, now(), now()),
    (v_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p5-d-' || v_d || '@example.invalid', '{"full_name":"Member D"}'::jsonb, now(), now()),
    (v_e, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p5-e-' || v_e || '@example.invalid', '{"full_name":"Pending E"}'::jsonb, now(), now());
end $$;

set local role authenticated;

-- Admin A creates community + invite code; B and D join by code; E requests to join (pending)
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_e text := current_setting('test.user_e');
  v_cid uuid;
  v_other_cid uuid;
  v_code text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  v_cid := public.create_community('Phase 5 Main Community', 'Main test community');
  v_other_cid := public.create_community('Phase 5 Other Community', 'Other community');
  select ci.code into v_code from public.community_invites ci where ci.community_id = v_cid;

  perform set_config('test.cid', v_cid::text, true);
  perform set_config('test.other_cid', v_other_cid::text, true);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  perform public.request_to_join(v_cid);
end $$;

-- b) B creates anonymous + named post; D creates a post; verify get_feed anonymity rules
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_anon_id uuid;
  v_named_id uuid;
  v_d_post_id uuid;
  v_author_name text;
  v_is_mine boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  v_anon_id := public.create_post(v_cid, 'Anonymous water leak near the parking lot entrance.', 'water_power', v_cid::text || '/posts/' || gen_random_uuid()::text || '.jpg', true);
  v_named_id := public.create_post(v_cid, 'Named report about broken gate hinge at building two.', 'security', null, false);

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  v_d_post_id := public.create_post(v_cid, 'Trash bin near the east walkway needs replacement soon.', 'cleanliness', null, false);

  perform set_config('test.anon_post', v_anon_id::text, true);
  perform set_config('test.named_post', v_named_id::text, true);
  perform set_config('test.d_post', v_d_post_id::text, true);

  -- Check as member D
  select f.author_name, f.is_mine into v_author_name, v_is_mine
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_id;
  if v_author_name is not null or v_is_mine is not false then
    raise exception 'Member D should see NULL author_name and is_mine=false for anon post, got % / %', v_author_name, v_is_mine;
  end if;

  select f.author_name, f.is_mine into v_author_name, v_is_mine
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_named_id;
  if v_author_name <> 'Member B' or v_is_mine is not false then
    raise exception 'Member D should see "Member B" and is_mine=false for named post, got % / %', v_author_name, v_is_mine;
  end if;

  -- Check as author B (author_name MUST still be NULL on anonymous post; is_mine=true)
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select f.author_name, f.is_mine into v_author_name, v_is_mine
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_id;
  if v_author_name is not null or v_is_mine is not true then
    raise exception 'Author B should see NULL author_name and is_mine=true for anon post, got % / %', v_author_name, v_is_mine;
  end if;

  -- Check as admin A (get_feed MUST still return NULL author_name for anon post)
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  select f.author_name into v_author_name
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_id;
  if v_author_name is not null then
    raise exception 'Admin A should see NULL author_name in get_feed for anon post, got %', v_author_name;
  end if;
end $$;

-- c) post_authors RLS: members cannot see each other's rows; B sees own; A sees all
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_anon_id uuid := current_setting('test.anon_post')::uuid;
  v_named_id uuid := current_setting('test.named_post')::uuid;
  v_d_post_id uuid := current_setting('test.d_post')::uuid;
  v_count int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.post_authors where post_id in (v_anon_id, v_named_id);
  if v_count <> 2 then
    raise exception 'Member B should see own 2 post_authors rows, saw %', v_count;
  end if;
  select count(*) into v_count from public.post_authors where post_id = v_d_post_id;
  if v_count <> 0 then
    raise exception 'Member B should see 0 post_authors rows for D, saw %', v_count;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.post_authors where post_id in (v_anon_id, v_named_id);
  if v_count <> 0 then
    raise exception 'Member D should see 0 post_authors rows for B, saw %', v_count;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.post_authors where post_id in (v_anon_id, v_named_id, v_d_post_id);
  if v_count <> 3 then
    raise exception 'Admin A should see all 3 post_authors rows, saw %', v_count;
  end if;
end $$;

-- d) Outsider C gets errors from get_feed, get_post, create_post, and sees 0 rows from posts
do $$
declare
  v_c text := current_setting('test.user_c');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_anon_id uuid := current_setting('test.anon_post')::uuid;
  v_count int;
  v_failed boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.posts where community_id = v_cid;
  if v_count <> 0 then
    raise exception 'Outsider C should see 0 posts, saw %', v_count;
  end if;

  v_failed := false;
  begin
    perform * from public.get_feed(v_cid, 'new', null, 20, 0);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected get_feed to fail for outsider C'; end if;

  v_failed := false;
  begin
    perform * from public.get_post(v_anon_id);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected get_post to fail for outsider C'; end if;

  v_failed := false;
  begin
    perform public.create_post(v_cid, 'Outsider attempting to post in private community.', 'general', null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected create_post to fail for outsider C'; end if;
end $$;

-- e) Pending member E cannot create a post or read the feed
do $$
declare
  v_e text := current_setting('test.user_e');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_count int;
  v_failed boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.posts where community_id = v_cid;
  if v_count <> 0 then
    raise exception 'Pending member E should see 0 posts, saw %', v_count;
  end if;

  v_failed := false;
  begin
    perform * from public.get_feed(v_cid, 'new', null, 20, 0);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected get_feed to fail for pending member E'; end if;

  v_failed := false;
  begin
    perform public.create_post(v_cid, 'Pending member attempting to post before approval.', 'general', null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected create_post to fail for pending member E'; end if;
end $$;

-- f) Direct INSERT into posts or post_authors by member fails
-- g) create_post rejects a photo path from another community
-- h) A body of 9 characters is rejected
do $$
declare
  v_b uuid := current_setting('test.user_b')::uuid;
  v_cid uuid := current_setting('test.cid')::uuid;
  v_other_cid uuid := current_setting('test.other_cid')::uuid;
  v_anon_id uuid := current_setting('test.anon_post')::uuid;
  v_failed boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);

  v_failed := false;
  begin
    insert into public.posts (community_id, body, category)
    values (v_cid, 'Direct insert should be blocked by RLS and privileges.', 'general');
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected direct INSERT into posts to fail'; end if;

  v_failed := false;
  begin
    insert into public.post_authors (post_id, author_id)
    values (v_anon_id, v_b);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected direct INSERT into post_authors to fail'; end if;

  v_failed := false;
  begin
    perform public.create_post(v_cid, 'Trying to attach another community photo path here.', 'general', v_other_cid::text || '/posts/' || gen_random_uuid()::text || '.jpg', false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected create_post to reject cross-community photo path'; end if;

  v_failed := false;
  begin
    perform public.create_post(v_cid, '123456789', 'general', null, false);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected create_post to reject 9-character body'; end if;

  raise notice 'ALL PHASE 5 TESTS PASSED';
end $$;

rollback;
