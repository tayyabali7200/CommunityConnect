-- Phase 6 RLS, vote trigger, cast_vote RPC, feed sorting, and anonymity regression test script
-- Paste into the Supabase Dashboard SQL Editor and run.
-- Wrapped in BEGIN ... ROLLBACK so no test data persists.

begin;

-- Setup throwaway users:
-- A = admin, B = active member 1, D = active member 2, C = outsider, E = pending member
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
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p6-a-' || v_a || '@example.invalid', '{"full_name":"Admin A"}'::jsonb, now(), now()),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p6-b-' || v_b || '@example.invalid', '{"full_name":"Member B"}'::jsonb, now(), now()),
    (v_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p6-d-' || v_d || '@example.invalid', '{"full_name":"Member D"}'::jsonb, now(), now()),
    (v_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p6-c-' || v_c || '@example.invalid', '{"full_name":"Outsider C"}'::jsonb, now(), now()),
    (v_e, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p6-e-' || v_e || '@example.invalid', '{"full_name":"Pending E"}'::jsonb, now(), now());
end $$;

set local role authenticated;

-- Admin A creates community + invite; B and D join; E requests (pending); B creates 2 posts
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_e text := current_setting('test.user_e');
  v_cid uuid;
  v_code text;
  v_post1 uuid;
  v_post2 uuid;
  v_anon_post uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  v_cid := public.create_community('Phase 6 Voting Community', 'Voting test community');
  select ci.code into v_code from public.community_invites ci where ci.community_id = v_cid;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  perform public.request_to_join(v_cid);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  v_post1 := public.create_post(v_cid, 'First test post for voting transition verification.', 'general', null, false);
  v_post2 := public.create_post(v_cid, 'Second test post that will stay at score zero.', 'security', null, false);
  v_anon_post := public.create_post(v_cid, 'Anonymous test post verifying author stays hidden.', 'cleanliness', null, true);

  perform set_config('test.cid', v_cid::text, true);
  perform set_config('test.post1', v_post1::text, true);
  perform set_config('test.post2', v_post2::text, true);
  perform set_config('test.anon_post', v_anon_post::text, true);
end $$;

-- a) Vote math & trigger consistency (asserted against sum of votes as superuser)
do $$
declare
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_post1 uuid := current_setting('test.post1')::uuid;
  v_score integer;
  v_my_vote smallint;
  v_sum integer;
  v_post_score integer;
begin
  -- Step 1: B votes +1 => score 1, my_vote 1
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select cv.score, cv.my_vote into v_score, v_my_vote from public.cast_vote(v_post1, 1::smallint) cv;
  if v_score <> 1 or v_my_vote <> 1 then
    raise exception 'Expected score=1 my_vote=1 after B upvote, got score=% my_vote=%', v_score, v_my_vote;
  end if;

  -- Step 2: D votes +1 => score 2, my_vote 1
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  select cv.score, cv.my_vote into v_score, v_my_vote from public.cast_vote(v_post1, 1::smallint) cv;
  if v_score <> 2 or v_my_vote <> 1 then
    raise exception 'Expected score=2 my_vote=1 after D upvote, got score=% my_vote=%', v_score, v_my_vote;
  end if;

  -- Step 3: D switches to -1 => score 0, my_vote -1
  select cv.score, cv.my_vote into v_score, v_my_vote from public.cast_vote(v_post1, (-1)::smallint) cv;
  if v_score <> 0 or v_my_vote <> -1 then
    raise exception 'Expected score=0 my_vote=-1 after D switch, got score=% my_vote=%', v_score, v_my_vote;
  end if;

  -- Step 4: B removes vote (0) => score -1, my_vote null
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select cv.score, cv.my_vote into v_score, v_my_vote from public.cast_vote(v_post1, 0::smallint) cv;
  if v_score <> -1 or v_my_vote is not null then
    raise exception 'Expected score=-1 my_vote=NULL after B remove, got score=% my_vote=%', v_score, v_my_vote;
  end if;

  -- Switch to owner temporarily to verify posts.score matches SUM(votes.value) across all voters
  reset role;
  select coalesce(sum(value), 0)::integer into v_sum from public.votes where post_id = v_post1;
  select score into v_post_score from public.posts where id = v_post1;
  if v_post_score <> v_sum or v_post_score <> -1 then
    raise exception 'posts.score (%) does not match SUM(votes.value) (%)', v_post_score, v_sum;
  end if;
  set local role authenticated;
end $$;

-- Verify step-by-step SUM consistency across insert, update, delete directly as owner
reset role;
do $$
declare
  v_b uuid := current_setting('test.user_b')::uuid;
  v_d uuid := current_setting('test.user_d')::uuid;
  v_post2 uuid := current_setting('test.post2')::uuid;
  v_sum integer;
  v_score integer;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post2, 1::smallint);
  reset role;
  select coalesce(sum(value), 0)::integer into v_sum from public.votes where post_id = v_post2;
  select score into v_score from public.posts where id = v_post2;
  if v_score <> v_sum or v_score <> 1 then raise exception 'Step 1 mismatch: % vs %', v_score, v_sum; end if;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_d::text, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post2, 1::smallint);
  reset role;
  select coalesce(sum(value), 0)::integer into v_sum from public.votes where post_id = v_post2;
  select score into v_score from public.posts where id = v_post2;
  if v_score <> v_sum or v_score <> 2 then raise exception 'Step 2 mismatch: % vs %', v_score, v_sum; end if;

  set local role authenticated;
  perform public.cast_vote(v_post2, (-1)::smallint);
  reset role;
  select coalesce(sum(value), 0)::integer into v_sum from public.votes where post_id = v_post2;
  select score into v_score from public.posts where id = v_post2;
  if v_score <> v_sum or v_score <> 0 then raise exception 'Step 3 mismatch: % vs %', v_score, v_sum; end if;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post2, 0::smallint);
  reset role;
  select coalesce(sum(value), 0)::integer into v_sum from public.votes where post_id = v_post2;
  select score into v_score from public.posts where id = v_post2;
  if v_score <> v_sum or v_score <> -1 then raise exception 'Step 4 mismatch: % vs %', v_score, v_sum; end if;

  -- Clean post2 votes back to 0 for sorting check below
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_d::text, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post2, 0::smallint);
end $$;

set local role authenticated;

-- b) Values 2 and -5 are rejected
-- c) Outsider C and Pending E receive the generic "Post not found" error
-- d) Direct INSERT/UPDATE/DELETE on votes by a member fails
-- e) B can SELECT only B's own vote rows, not D's
do $$
declare
  v_b uuid := current_setting('test.user_b')::uuid;
  v_d uuid := current_setting('test.user_d')::uuid;
  v_c text := current_setting('test.user_c');
  v_e text := current_setting('test.user_e');
  v_post1 uuid := current_setting('test.post1')::uuid;
  v_post2 uuid := current_setting('test.post2')::uuid;
  v_failed boolean;
  v_err text;
  v_count int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);

  -- b) invalid values
  v_failed := false;
  begin
    perform public.cast_vote(v_post1, 2::smallint);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected cast_vote(2) to fail'; end if;

  v_failed := false;
  begin
    perform public.cast_vote(v_post1, (-5)::smallint);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected cast_vote(-5) to fail'; end if;

  -- c) outsider C and pending E get generic "Post not found" error
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    perform public.cast_vote(v_post1, 1::smallint);
  exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'Post not found' then
    raise exception 'Expected generic "Post not found" for outsider C, got %', v_err;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    perform public.cast_vote(v_post1, 1::smallint);
  exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'Post not found' then
    raise exception 'Expected generic "Post not found" for pending member E, got %', v_err;
  end if;

  -- Non-existent post returns the exact same generic error
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    perform public.cast_vote(gen_random_uuid(), 1::smallint);
  exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'Post not found' then
    raise exception 'Expected generic "Post not found" for missing post, got %', v_err;
  end if;

  -- d) direct INSERT / UPDATE / DELETE on votes by member B fail
  v_failed := false;
  begin
    insert into public.votes (post_id, user_id, value) values (v_post2, v_b, 1::smallint);
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected direct INSERT into votes to fail'; end if;

  v_failed := false;
  begin
    update public.votes set value = 1::smallint where post_id = v_post1;
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected direct UPDATE on votes to fail'; end if;

  v_failed := false;
  begin
    delete from public.votes where post_id = v_post1;
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Expected direct DELETE on votes to fail'; end if;

  -- e) B sees only B's own vote rows (currently D has -1 on post1, B has none; B votes +1 on post2)
  perform public.cast_vote(v_post2, 1::smallint);
  select count(*) into v_count from public.votes where user_id = v_d;
  if v_count <> 0 then
    raise exception 'Member B should see 0 of D''s vote rows, saw %', v_count;
  end if;
  select count(*) into v_count from public.votes where user_id = v_b;
  if v_count <> 1 then
    raise exception 'Member B should see own 1 vote row, saw %', v_count;
  end if;
end $$;

-- f) get_feed returns my_vote properly and p_sort => 'top' orders by score desc
-- g) anonymous authors remain NULL in get_feed
do $$
declare
  v_b text := current_setting('test.user_b');
  v_a text := current_setting('test.user_a');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_post1 uuid := current_setting('test.post1')::uuid;
  v_post2 uuid := current_setting('test.post2')::uuid;
  v_anon_post uuid := current_setting('test.anon_post')::uuid;
  v_my_vote smallint;
  v_first_id uuid;
  v_last_id uuid;
  v_author_name text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);

  -- post2 has B's +1 (score 1), anon_post has 0 votes (score 0), post1 has D's -1 (score -1)
  select f.my_vote into v_my_vote
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_post2;
  if v_my_vote <> 1 then
    raise exception 'Expected my_vote=1 for B on post2 in get_feed, got %', v_my_vote;
  end if;

  select f.my_vote into v_my_vote
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_post;
  if v_my_vote is not null then
    raise exception 'Expected my_vote=NULL for B on unvoted anon_post in get_feed, got %', v_my_vote;
  end if;

  -- Check get_post returns my_vote too
  select gp.my_vote into v_my_vote from public.get_post(v_post2) gp;
  if v_my_vote <> 1 then
    raise exception 'Expected my_vote=1 for B on post2 in get_post, got %', v_my_vote;
  end if;

  -- Top sort: first must be post2 (score 1), last must be post1 (score -1)
  select f.id into v_first_id
  from public.get_feed(v_cid, 'top', null, 20, 0) f limit 1;
  if v_first_id <> v_post2 then
    raise exception 'Expected top-sorted first post to be post2 (score 1), got %', v_first_id;
  end if;

  select f.id into v_last_id
  from public.get_feed(v_cid, 'top', null, 20, 0) f offset 2 limit 1;
  if v_last_id <> v_post1 then
    raise exception 'Expected top-sorted last post to be post1 (score -1), got %', v_last_id;
  end if;

  -- g) Anonymous author_name MUST still be NULL for both member and admin
  select f.author_name into v_author_name
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_post;
  if v_author_name is not null then
    raise exception 'Anonymous post author_name leaked to author B: %', v_author_name;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  select f.author_name into v_author_name
  from public.get_feed(v_cid, 'new', null, 20, 0) f where f.id = v_anon_post;
  if v_author_name is not null then
    raise exception 'Anonymous post author_name leaked to admin A: %', v_author_name;
  end if;

  raise notice 'ALL PHASE 6 TESTS PASSED';
end $$;

rollback;
