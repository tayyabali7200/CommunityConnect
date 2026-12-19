-- Phase 2 RLS & constraint verification script
-- Paste into the Supabase Dashboard SQL Editor and run.
-- Wrapped in BEGIN ... ROLLBACK so no test data persists.

begin;

-- Setup three throwaway users (Admin A, Member B, Outsider C)
do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_c uuid := gen_random_uuid();
begin
  perform set_config('test.user_a', v_a::text, true);
  perform set_config('test.user_b', v_b::text, true);
  perform set_config('test.user_c', v_c::text, true);

  insert into auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values
    (
      v_a,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'phase2-admin-' || v_a::text || '@example.invalid',
      '{"full_name": "Admin User"}'::jsonb,
      now(),
      now()
    ),
    (
      v_b,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'phase2-member-' || v_b::text || '@example.invalid',
      '{"full_name": "Member User"}'::jsonb,
      now(),
      now()
    ),
    (
      v_c,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'phase2-outsider-' || v_c::text || '@example.invalid',
      '{"full_name": "Outsider User"}'::jsonb,
      now(),
      now()
    );
end $$;

-- a) A creates a community and gets an invite code; B and C cannot SELECT community_invites
set local role authenticated;

do $$
declare
  v_a text := current_setting('test.user_a');
  v_cid uuid;
  v_code text;
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_a, 'role', 'authenticated')::text,
    true
  );

  v_cid := public.create_community('Phase 2 Test Community', 'Testing community RLS');
  if v_cid is null then
    raise exception 'Expected create_community to return a community UUID';
  end if;

  select ci.code
  into v_code
  from public.community_invites ci
  where ci.community_id = v_cid;

  if v_code is null or v_code !~ '^COMM-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$' then
    raise exception 'Expected valid COMM-XXXX invite code for admin A, got %', v_code;
  end if;

  perform set_config('test.community_id', v_cid::text, true);
  perform set_config('test.invite_code', v_code, true);
end $$;

do $$
declare
  v_b text := current_setting('test.user_b');
  v_c text := current_setting('test.user_c');
  v_cid uuid := current_setting('test.community_id')::uuid;
  v_count int;
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_b, 'role', 'authenticated')::text,
    true
  );
  select count(*) into v_count from public.community_invites where community_id = v_cid;
  if v_count <> 0 then
    raise exception 'Expected non-member B to see 0 invites, got %', v_count;
  end if;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_c, 'role', 'authenticated')::text,
    true
  );
  select count(*) into v_count from public.community_invites where community_id = v_cid;
  if v_count <> 0 then
    raise exception 'Expected outsider C to see 0 invites, got %', v_count;
  end if;
end $$;

-- b) B joins by code and becomes active; B still cannot read community_invites;
--    C cannot see the community row; C requests to join (pending) and still cannot read other data
do $$
declare
  v_b uuid := current_setting('test.user_b')::uuid;
  v_c uuid := current_setting('test.user_c')::uuid;
  v_cid uuid := current_setting('test.community_id')::uuid;
  v_code text := current_setting('test.invite_code');
  v_joined_cid uuid;
  v_status public.member_status;
  v_role public.member_role;
  v_count int;
begin
  -- B joins by code
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_b::text, 'role', 'authenticated')::text,
    true
  );
  v_joined_cid := public.join_by_code(lower(v_code));
  if v_joined_cid <> v_cid then
    raise exception 'Expected join_by_code to return %, got %', v_cid, v_joined_cid;
  end if;

  select m.status, m.role
  into v_status, v_role
  from public.memberships m
  where m.community_id = v_cid and m.user_id = v_b;

  if v_status <> 'active'::public.member_status or v_role <> 'member'::public.member_role then
    raise exception 'Expected B to be active member, got role=% status=%', v_role, v_status;
  end if;

  -- Active member B still cannot read invite code
  select count(*) into v_count from public.community_invites where community_id = v_cid;
  if v_count <> 0 then
    raise exception 'Expected active member B to see 0 invites, got %', v_count;
  end if;

  -- C cannot see the community row before requesting
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_c::text, 'role', 'authenticated')::text,
    true
  );
  select count(*) into v_count from public.communities where id = v_cid;
  if v_count <> 0 then
    raise exception 'Expected outsider C to see 0 communities, got %', v_count;
  end if;

  -- C requests to join -> pending membership
  perform public.request_to_join(v_cid);

  select m.status, m.role
  into v_status, v_role
  from public.memberships m
  where m.community_id = v_cid and m.user_id = v_c;

  if v_status <> 'pending'::public.member_status or v_role <> 'member'::public.member_role then
    raise exception 'Expected C to be pending member, got role=% status=%', v_role, v_status;
  end if;

  -- C still cannot read other members' memberships or community invites
  select count(*) into v_count from public.memberships where community_id = v_cid and user_id <> v_c;
  if v_count <> 0 then
    raise exception 'Expected pending user C to see 0 other memberships, got %', v_count;
  end if;

  select count(*) into v_count from public.community_invites where community_id = v_cid;
  if v_count <> 0 then
    raise exception 'Expected pending user C to see 0 invites, got %', v_count;
  end if;
end $$;

-- c) A second admin membership for the same community is impossible
reset role;

do $$
declare
  v_b uuid := current_setting('test.user_b')::uuid;
  v_cid uuid := current_setting('test.community_id')::uuid;
  v_failed boolean := false;
begin
  begin
    update public.memberships
    set role = 'admin'::public.member_role
    where community_id = v_cid and user_id = v_b;
  exception
    when unique_violation then
      v_failed := true;
  end;

  if not v_failed then
    raise exception 'Expected unique_violation when creating a second admin in the same community';
  end if;
end $$;

-- d) B cannot update or delete memberships; A can
set local role authenticated;

do $$
declare
  v_a uuid := current_setting('test.user_a')::uuid;
  v_b uuid := current_setting('test.user_b')::uuid;
  v_c uuid := current_setting('test.user_c')::uuid;
  v_cid uuid := current_setting('test.community_id')::uuid;
  v_rows int;
begin
  -- Member B attempts to approve or delete C
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_b::text, 'role', 'authenticated')::text,
    true
  );

  update public.memberships
  set status = 'active'::public.member_status
  where community_id = v_cid and user_id = v_c;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'Expected member B update to affect 0 rows, affected %', v_rows;
  end if;

  delete from public.memberships
  where community_id = v_cid and user_id = v_c;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'Expected member B delete to affect 0 rows, affected %', v_rows;
  end if;

  -- Admin A approves then deletes C
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_a::text, 'role', 'authenticated')::text,
    true
  );

  update public.memberships
  set status = 'active'::public.member_status
  where community_id = v_cid and user_id = v_c;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'Expected admin A update to affect 1 row, affected %', v_rows;
  end if;

  delete from public.memberships
  where community_id = v_cid and user_id = v_c;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'Expected admin A delete to affect 1 row, affected %', v_rows;
  end if;
end $$;

-- e) A user can read only their own profile
do $$
declare
  v_a uuid := current_setting('test.user_a')::uuid;
  v_b uuid := current_setting('test.user_b')::uuid;
  v_count int;
  v_seen_id uuid;
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_b::text, 'role', 'authenticated')::text,
    true
  );

  select count(*) into v_count from public.profiles;
  if v_count <> 1 then
    raise exception 'Expected user B to see exactly 1 profile, saw %', v_count;
  end if;

  select id into v_seen_id from public.profiles limit 1;
  if v_seen_id <> v_b then
    raise exception 'Expected user B to see only own profile %, saw %', v_b, v_seen_id;
  end if;

  select count(*) into v_count from public.profiles where id = v_a;
  if v_count <> 0 then
    raise exception 'Expected user B to see 0 rows for user A profile, saw %', v_count;
  end if;

  raise notice 'ALL PHASE 2 TESTS PASSED';
end $$;

rollback;
