-- Phase 9 RLS, notification triggers, anonymity, and read/unread RPC test script
-- Paste into the Supabase Dashboard SQL Editor and run.
-- Wrapped in BEGIN ... ROLLBACK so no test data persists.
-- NOTE: Supabase Realtime WebSocket delivery cannot be tested in SQL; verify on device.

begin;

-- Setup throwaway users:
-- A = admin, B = anonymous post author (also self-upvoter), D = upvoter, E = downvoter,
-- F = non-voter, G = pending member (later approved), H = pending member (later declined),
-- R = removed upvoter
do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_d uuid := gen_random_uuid();
  v_e uuid := gen_random_uuid();
  v_f uuid := gen_random_uuid();
  v_g uuid := gen_random_uuid();
  v_h uuid := gen_random_uuid();
  v_r uuid := gen_random_uuid();
begin
  perform set_config('test.user_a', v_a::text, true);
  perform set_config('test.user_b', v_b::text, true);
  perform set_config('test.user_d', v_d::text, true);
  perform set_config('test.user_e', v_e::text, true);
  perform set_config('test.user_f', v_f::text, true);
  perform set_config('test.user_g', v_g::text, true);
  perform set_config('test.user_h', v_h::text, true);
  perform set_config('test.user_r', v_r::text, true);
  perform set_config('test.b_email', 'p9-b-' || v_b || '@example.invalid', true);

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-a-' || v_a || '@example.invalid', '{"full_name":"Admin A"}'::jsonb, now(), now()),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-b-' || v_b || '@example.invalid', '{"full_name":"SecretAuthorB"}'::jsonb, now(), now()),
    (v_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-d-' || v_d || '@example.invalid', '{"full_name":"Upvoter D"}'::jsonb, now(), now()),
    (v_e, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-e-' || v_e || '@example.invalid', '{"full_name":"Downvoter E"}'::jsonb, now(), now()),
    (v_f, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-f-' || v_f || '@example.invalid', '{"full_name":"Nonvoter F"}'::jsonb, now(), now()),
    (v_g, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-g-' || v_g || '@example.invalid', '{"full_name":"Pending G"}'::jsonb, now(), now()),
    (v_h, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-h-' || v_h || '@example.invalid', '{"full_name":"Pending H"}'::jsonb, now(), now()),
    (v_r, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p9-r-' || v_r || '@example.invalid', '{"full_name":"Removed R"}'::jsonb, now(), now());
end $$;

set local role authenticated;

-- Setup community, memberships, anonymous post, votes, and remove upvoter R before update
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_e text := current_setting('test.user_e');
  v_f text := current_setting('test.user_f');
  v_g text := current_setting('test.user_g');
  v_h text := current_setting('test.user_h');
  v_r text := current_setting('test.user_r');
  v_cid uuid;
  v_code text;
  v_post_id uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  v_cid := public.create_community('Oakwood Heights', 'Phase 9 notifications test community');
  select ci.code into v_code from public.community_invites ci where ci.community_id = v_cid;
  perform set_config('test.cid', v_cid::text, true);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);
  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);
  perform set_config('request.jwt.claims', json_build_object('sub', v_f, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);
  perform set_config('request.jwt.claims', json_build_object('sub', v_r, 'role', 'authenticated')::text, true);
  perform public.join_by_code(v_code);

  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated')::text, true);
  perform public.request_to_join(v_cid);
  perform set_config('request.jwt.claims', json_build_object('sub', v_h, 'role', 'authenticated')::text, true);
  perform public.request_to_join(v_cid);

  -- B creates an anonymous post and upvotes their own post (test dedup)
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  v_post_id := public.create_post(v_cid, 'Flickering staircase light on the third floor landing.', 'security', null, true);
  perform set_config('test.post_id', v_post_id::text, true);
  perform public.cast_vote(v_post_id, 1::smallint);

  -- D upvotes, E downvotes, R upvotes (then A removes R before updating the post)
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post_id, 1::smallint);
  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post_id, (-1)::smallint);
  perform set_config('request.jwt.claims', json_build_object('sub', v_r, 'role', 'authenticated')::text, true);
  perform public.cast_vote(v_post_id, 1::smallint);

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  perform public.remove_member(v_cid, v_r::uuid);
end $$;

-- a) Status change notifies ONLY B and D (1 each, dedup for B who also upvoted); A, E, F, G, R get none
-- b) Status change => status_changed with label; later note-only update => admin_response
-- d) Notification message contains no author name or email
-- e) Removed upvoter R gets no post-update notification
do $$
declare
  v_a text := current_setting('test.user_a');
  v_b text := current_setting('test.user_b');
  v_d text := current_setting('test.user_d');
  v_e text := current_setting('test.user_e');
  v_f text := current_setting('test.user_f');
  v_g text := current_setting('test.user_g');
  v_r text := current_setting('test.user_r');
  v_b_email text := current_setting('test.b_email');
  v_post_id uuid := current_setting('test.post_id')::uuid;
  v_count int;
  v_type public.notification_type;
  v_msg text;
  v_b_notif_id uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  perform public.admin_update_post(v_post_id, 'in_progress'::public.post_status, 'Electrician scheduled.', null, null, false);

  -- Check B (author + self-upvoter => exactly 1 notification, status_changed, contains label, no name/email)
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.notifications;
  if v_count <> 1 then raise exception 'Expected B to have 1 notification, got %', v_count; end if;

  select n.id, n.type, n.message into v_b_notif_id, v_type, v_msg
  from public.notifications n limit 1;
  perform set_config('test.b_notif_id', v_b_notif_id::text, true);

  if v_type <> 'status_changed'::public.notification_type then
    raise exception 'Expected status_changed, got %', v_type;
  end if;
  if v_msg not like '%In Progress%' or v_msg not like '%The admin left a note.%' then
    raise exception 'Unexpected status_changed message: %', v_msg;
  end if;
  if v_msg ilike '%SecretAuthorB%' or v_msg ilike '%' || v_b_email || '%' then
    raise exception 'Anonymous author leaked in notification message: %', v_msg;
  end if;

  -- Check D (upvoter => 1 notification)
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.notifications;
  if v_count <> 1 then raise exception 'Expected D to have 1 notification, got %', v_count; end if;

  -- Check A, E, F, G got 0 notifications from the post update
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  if (select count(*) from public.notifications) <> 0 then raise exception 'Admin A should get 0 notifications'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  if (select count(*) from public.notifications) <> 0 then raise exception 'Downvoter E should get 0 notifications'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_f, 'role', 'authenticated')::text, true);
  if (select count(*) from public.notifications) <> 0 then raise exception 'Non-voter F should get 0 notifications'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated')::text, true);
  if (select count(*) from public.notifications) <> 0 then raise exception 'Pending G should get 0 notifications'; end if;

  -- Check removed upvoter R got ONLY membership_removed (0 post notifications)
  perform set_config('request.jwt.claims', json_build_object('sub', v_r, 'role', 'authenticated')::text, true);
  if (select count(*) from public.notifications where post_id = v_post_id) <> 0 then
    raise exception 'Removed upvoter R must not get post update notification';
  end if;
  if (select count(*) from public.notifications where type = 'membership_removed'::public.notification_type) <> 1 then
    raise exception 'Removed user R should have 1 membership_removed notification';
  end if;

  -- Second update: note-only on same status => admin_response
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  perform public.admin_update_post(v_post_id, 'in_progress'::public.post_status, 'Replacement parts arrived.', null, null, false);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select n.type into v_type from public.notifications n order by n.created_at desc, n.id desc limit 1;
  if v_type <> 'admin_response'::public.notification_type then
    raise exception 'Expected admin_response for note-only update, got %', v_type;
  end if;
end $$;

-- f) Membership triggers: approve G, decline pending H, remove D
do $$
declare
  v_a text := current_setting('test.user_a');
  v_d text := current_setting('test.user_d');
  v_g text := current_setting('test.user_g');
  v_h text := current_setting('test.user_h');
  v_cid uuid := current_setting('test.cid')::uuid;
  v_msg text;
  v_type public.notification_type;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  perform public.approve_member(v_cid, v_g::uuid);
  perform public.remove_member(v_cid, v_h::uuid);
  perform public.remove_member(v_cid, v_d::uuid);

  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated')::text, true);
  select n.type, n.message into v_type, v_msg from public.notifications n limit 1;
  if v_type <> 'membership_approved'::public.notification_type or v_msg not like '%Oakwood Heights%' then
    raise exception 'Unexpected G approval notification: % / %', v_type, v_msg;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_h, 'role', 'authenticated')::text, true);
  select n.type, n.message into v_type, v_msg from public.notifications n limit 1;
  if v_type <> 'membership_removed'::public.notification_type or v_msg not like '%declined%' then
    raise exception 'Unexpected H declined notification: % / %', v_type, v_msg;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  select n.type, n.message into v_type, v_msg from public.notifications n order by n.created_at desc, n.id desc limit 1;
  if v_type <> 'membership_removed'::public.notification_type or v_msg not like '%removed from Oakwood Heights%' then
    raise exception 'Unexpected D removed notification: % / %', v_type, v_msg;
  end if;
end $$;

-- g) RLS: direct SELECT shows only own rows; direct INSERT/UPDATE/DELETE fail
-- h) Unread count, mark_notification_read on another user's id is silent no-op, mark_all zeroes only caller
do $$
declare
  v_b uuid := current_setting('test.user_b')::uuid;
  v_d uuid := current_setting('test.user_d')::uuid;
  v_cid uuid := current_setting('test.cid')::uuid;
  v_b_notif_id uuid := current_setting('test.b_notif_id')::uuid;
  v_failed boolean;
  v_unread int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_d::text, 'role', 'authenticated')::text, true);
  if (select count(*) from public.notifications where user_id = v_b) <> 0 then
    raise exception 'D must not see B''s notifications';
  end if;

  -- Direct INSERT / UPDATE / DELETE fail
  v_failed := false;
  begin
    insert into public.notifications (user_id, community_id, type, message)
    values (v_d, v_cid, 'admin_response'::public.notification_type, 'Fake');
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Direct INSERT into notifications must fail'; end if;

  v_failed := false;
  begin
    update public.notifications set read_at = now();
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Direct UPDATE on notifications must fail'; end if;

  v_failed := false;
  begin
    delete from public.notifications;
  exception when others then v_failed := true; end;
  if not v_failed then raise exception 'Direct DELETE on notifications must fail'; end if;

  -- D tries to mark B's notification read => silent no-op
  perform public.mark_notification_read(v_b_notif_id);

  -- B still has 2 unread notifications (status_changed + admin_response)
  perform set_config('request.jwt.claims', json_build_object('sub', v_b::text, 'role', 'authenticated')::text, true);
  v_unread := public.get_unread_count();
  if v_unread <> 2 then raise exception 'Expected B unread=2, got %', v_unread; end if;

  -- B marks 1 read => unread=1
  perform public.mark_notification_read(v_b_notif_id);
  v_unread := public.get_unread_count();
  if v_unread <> 1 then raise exception 'Expected B unread=1 after mark read, got %', v_unread; end if;

  -- B marks all read => B unread=0, D unread still 3 (status_changed + admin_response + membership_removed)
  perform public.mark_all_notifications_read();
  if public.get_unread_count() <> 0 then raise exception 'Expected B unread=0 after mark all'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_d::text, 'role', 'authenticated')::text, true);
  v_unread := public.get_unread_count();
  if v_unread <> 3 then raise exception 'Expected D unread=3 unaffected by B, got %', v_unread; end if;

  raise notice 'ALL PHASE 9 TESTS PASSED';
end $$;

rollback;
