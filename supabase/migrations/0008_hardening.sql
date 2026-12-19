-- Phase 10: Rate limits (join_attempts & create_post hourly cap) and trigger privilege hardening

-- Lock down Phase 2 signup trigger function so authenticated/anon cannot invoke it directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Defense-in-depth: ensure anon has zero table grants on Phase 2 tables in schema public.
revoke all on public.profiles from public, anon;
revoke all on public.communities from public, anon;
revoke all on public.memberships from public, anon;
revoke all on public.community_invites from public, anon;

-- Track failed invite-code join attempts (RLS enabled, NO policies: SECURITY DEFINER only).
create table public.join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index join_attempts_user_attempted_at_idx
  on public.join_attempts (user_id, attempted_at desc);

alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from public, anon, authenticated;

-- RPC: join_by_code (same signature & valid-code behavior as 0002, plus rate limit)
-- Invalid codes insert a join_attempts row and RETURN NULL (raising would roll back the row).
create or replace function public.join_by_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_community_id uuid;
  v_recent_attempts integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Cheap housekeeping: prune attempts older than 1 day for this caller.
  delete from public.join_attempts
  where user_id = v_user_id
    and attempted_at < now() - interval '1 day';

  -- Enforce max 5 failed attempts in the last 15 minutes (even a valid code is blocked while locked).
  select count(*)::integer
  into v_recent_attempts
  from public.join_attempts
  where user_id = v_user_id
    and attempted_at > now() - interval '15 minutes';

  if v_recent_attempts >= 5 then
    raise exception 'Too many attempts. Please try again later.' using errcode = '42501';
  end if;

  if v_code = '' then
    insert into public.join_attempts (user_id) values (v_user_id);
    return null;
  end if;

  select ci.community_id
  into v_community_id
  from public.community_invites ci
  where ci.code = v_code;

  if v_community_id is null then
    insert into public.join_attempts (user_id) values (v_user_id);
    return null;
  end if;

  insert into public.memberships (community_id, user_id, role, status)
  values (v_community_id, v_user_id, 'member'::public.member_role, 'active'::public.member_status)
  on conflict (community_id, user_id) do update
    set status = 'active'::public.member_status
    where public.memberships.status = 'pending'::public.member_status;

  return v_community_id;
end;
$$;

revoke execute on function public.join_by_code(text) from public, anon;
grant execute on function public.join_by_code(text) to authenticated;

-- RPC: create_post (same signature & behavior as 0003, plus 10 posts/hour/community cap)
create or replace function public.create_post(
  p_community_id uuid,
  p_body text,
  p_category public.post_category,
  p_photo_path text default null,
  p_is_anonymous boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_photo_path text := nullif(btrim(coalesce(p_photo_path, '')), '');
  v_recent_posts integer;
  v_post_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not public.is_active_member(p_community_id) then
    raise exception 'Active community membership required' using errcode = '42501';
  end if;

  select count(*)::integer
  into v_recent_posts
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  where p.community_id = p_community_id
    and pa.author_id = v_user_id
    and p.created_at > now() - interval '1 hour';

  if v_recent_posts >= 10 then
    raise exception 'Posting limit reached. Please try again later.' using errcode = '42501';
  end if;

  if char_length(v_body) < 10 or char_length(v_body) > 500 then
    raise exception 'Post description must be between 10 and 500 characters' using errcode = '22023';
  end if;

  if v_photo_path is not null then
    if v_photo_path !~ ('^' || p_community_id::text || '/posts/[^/]+\.jpg$')
      or v_photo_path like '%..%' then
      raise exception 'Invalid photo path for this community' using errcode = '22023';
    end if;
  end if;

  insert into public.posts (community_id, body, category, photo_path, is_anonymous)
  values (p_community_id, v_body, p_category, v_photo_path, coalesce(p_is_anonymous, false))
  returning id into v_post_id;

  insert into public.post_authors (post_id, author_id)
  values (v_post_id, v_user_id);

  return v_post_id;
end;
$$;

revoke execute on function public.create_post(uuid, text, public.post_category, text, boolean) from public, anon;
grant execute on function public.create_post(uuid, text, public.post_category, text, boolean) to authenticated;
