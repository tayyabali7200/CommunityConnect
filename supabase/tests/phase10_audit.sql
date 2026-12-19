-- Phase 10 Read-Only Security & Schema Audit Script
-- Safe to paste and run in the Supabase Dashboard SQL Editor at any time.
--
-- WHAT THIS PROVES:
-- (a) Every table in schema `public` has Row-Level Security (RLS) enabled.
-- (b) No policy in schema `public` or on `storage.objects` uses an unconditional `true` expression.
-- (c) Every SECURITY DEFINER function in schema `public` pins `search_path=""` in `proconfig`.
-- (d) Role `anon` has no EXECUTE privilege on app functions in `public`, and `authenticated`
--     can execute ONLY the explicit allow-list of app RPCs and RLS helper predicates (never triggers).
-- (e) Table `public.posts` has no column whose name contains 'author' or 'user'.
-- (f) Storage bucket `post-photos` exists and is NOT public (`public = false`).
-- (g) Role `anon` has no SELECT privilege and no policies on any table in schema `public`.

-- (a) Every table in schema public has RLS enabled
do $$
declare
  v_unprotected text;
begin
  select string_agg(c.relname, ', ' order by c.relname)
  into v_unprotected
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relrowsecurity;

  if v_unprotected is not null then
    raise exception 'Audit (a) failed: tables without RLS: %', v_unprotected;
  end if;
end $$;

-- (b) No policy in schema public or on storage.objects has USING or WITH CHECK equal to true
do $$
declare
  v_bad_policies text;
begin
  select string_agg(schemaname || '.' || tablename || ':' || policyname, ', ')
  into v_bad_policies
  from pg_policies
  where (schemaname = 'public' or (schemaname = 'storage' and tablename = 'objects'))
    and (
      lower(btrim(coalesce(qual, ''))) in ('true', '(true)')
      or lower(btrim(coalesce(with_check, ''))) in ('true', '(true)')
    );

  if v_bad_policies is not null then
    raise exception 'Audit (b) failed: unconditional true policies found: %', v_bad_policies;
  end if;
end $$;

-- (c) Every SECURITY DEFINER function in schema public has search_path set to empty
--     (excludes Supabase's platform event_trigger helper `rls_auto_enable`, which pins search_path=pg_catalog).
do $$
declare
  v_bad_funcs text;
begin
  select string_agg(p.proname, ', ' order by p.proname)
  into v_bad_funcs
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and p.prorettype <> 'event_trigger'::regtype
    and not exists (
      select 1
      from unnest(coalesce(p.proconfig, array[]::text[])) cfg
      where cfg in ('search_path=', 'search_path=""', 'search_path=''''')
    );

  if v_bad_funcs is not null then
    raise exception 'Audit (c) failed: SECURITY DEFINER functions without empty search_path: %', v_bad_funcs;
  end if;
end $$;

-- (d) anon cannot EXECUTE any non-extension function in public;
--     authenticated can EXECUTE only the explicit allow-list of RPCs and RLS helpers.
do $$
declare
  v_anon_funcs text;
  v_auth_unexpected text;
  v_allowed_auth constant text[] := array[
    -- RLS helper predicates (must remain callable by authenticated during policy evaluation)
    'is_active_member',
    'is_community_admin',
    -- Phase 2 RPCs
    'create_community',
    'search_communities',
    'join_by_code',
    'request_to_join',
    -- Phase 5 RPCs
    'create_post',
    'get_feed',
    'get_post',
    -- Phase 6 RPCs
    'cast_vote',
    -- Phase 7 RPCs
    'admin_update_post',
    'get_post_updates',
    'get_community_updates',
    'get_admin_queue',
    'get_admin_post',
    -- Phase 8 RPCs
    'get_members',
    'approve_member',
    'remove_member',
    'admin_regenerate_invite_code',
    'get_community_stats',
    'admin_delete_post',
    -- Phase 9 RPCs
    'get_notifications',
    'get_unread_count',
    'mark_notification_read',
    'mark_all_notifications_read'
  ];
begin
  -- Exclude extension-owned functions (pg_depend deptype = 'e') and Supabase event_trigger helpers
  -- (event_trigger functions such as `rls_auto_enable` cannot be called directly via SQL or RPC).
  select string_agg(p.proname, ', ' order by p.proname)
  into v_anon_funcs
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prorettype <> 'event_trigger'::regtype
    and not exists (
      select 1
      from pg_depend d
      where d.objid = p.oid
        and d.classid = 'pg_proc'::regclass
        and d.deptype = 'e'
    )
    and has_function_privilege('anon', p.oid, 'EXECUTE');

  if v_anon_funcs is not null then
    raise exception 'Audit (d) failed: anon has EXECUTE on: %', v_anon_funcs;
  end if;

  select string_agg(p.proname, ', ' order by p.proname)
  into v_auth_unexpected
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prorettype <> 'event_trigger'::regtype
    and not exists (
      select 1
      from pg_depend d
      where d.objid = p.oid
        and d.classid = 'pg_proc'::regclass
        and d.deptype = 'e'
    )
    and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    and not (p.proname = any(v_allowed_auth));

  if v_auth_unexpected is not null then
    raise exception 'Audit (d) failed: authenticated has unexpected EXECUTE on: %', v_auth_unexpected;
  end if;
end $$;

-- (e) posts table has no column whose name contains 'author' or 'user'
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
    raise exception 'Audit (e) failed: posts contains forbidden columns: %', v_bad_cols;
  end if;
end $$;

-- (f) storage bucket post-photos exists and is NOT public
do $$
declare
  v_public boolean;
begin
  select b.public
  into v_public
  from storage.buckets b
  where b.id = 'post-photos';

  if v_public is null then
    raise exception 'Audit (f) failed: bucket post-photos does not exist';
  end if;

  if v_public then
    raise exception 'Audit (f) failed: bucket post-photos must not be public';
  end if;
end $$;

-- (g) anon has no SELECT grant and no SELECT/ALL policy on any table in schema public
do $$
declare
  v_anon_grants text;
  v_anon_policies text;
begin
  select string_agg(c.relname, ', ' order by c.relname)
  into v_anon_grants
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and has_table_privilege('anon', c.oid, 'SELECT');

  if v_anon_grants is not null then
    raise exception 'Audit (g) failed: anon has SELECT grant on: %', v_anon_grants;
  end if;

  select string_agg(tablename || ':' || policyname, ', ')
  into v_anon_policies
  from pg_policies
  where schemaname = 'public'
    and 'anon' = any(roles);

  if v_anon_policies is not null then
    raise exception 'Audit (g) failed: policies granted to anon: %', v_anon_policies;
  end if;

  raise notice 'AUDIT PASSED';
end $$;
