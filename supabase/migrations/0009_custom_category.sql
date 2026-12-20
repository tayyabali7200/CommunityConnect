-- Phase 11 follow-up: Optional custom category text on posts ("Other" option)
-- Keeps existing post_category enum unchanged for transaction safety and backward compatibility.

alter table public.posts
  add column if not exists custom_category text null;

alter table public.posts
  drop constraint if exists posts_custom_category_length;

alter table public.posts
  add constraint posts_custom_category_length check (
    custom_category is null
    or (char_length(btrim(custom_category)) >= 2 and char_length(custom_category) <= 30)
  );

-- Replace create_post with a 6th optional parameter p_custom_category (drop 5-arg overload to avoid ambiguity).
drop function if exists public.create_post(uuid, text, public.post_category, text, boolean);

create or replace function public.create_post(
  p_community_id uuid,
  p_body text,
  p_category public.post_category,
  p_photo_path text default null,
  p_is_anonymous boolean default false,
  p_custom_category text default null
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
  v_custom_category text := nullif(btrim(coalesce(p_custom_category, '')), '');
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

  if v_custom_category is not null and (char_length(v_custom_category) < 2 or char_length(v_custom_category) > 30) then
    raise exception 'Custom category must be between 2 and 30 characters' using errcode = '22023';
  end if;

  if v_photo_path is not null then
    if v_photo_path !~ ('^' || p_community_id::text || '/posts/[^/]+\.jpg$')
      or v_photo_path like '%..%' then
      raise exception 'Invalid photo path for this community' using errcode = '22023';
    end if;
  end if;

  insert into public.posts (community_id, body, category, custom_category, photo_path, is_anonymous)
  values (
    p_community_id,
    v_body,
    p_category,
    v_custom_category,
    v_photo_path,
    coalesce(p_is_anonymous, false)
  )
  returning id into v_post_id;

  insert into public.post_authors (post_id, author_id)
  values (v_post_id, v_user_id);

  return v_post_id;
end;
$$;

revoke execute on function public.create_post(uuid, text, public.post_category, text, boolean, text) from public, anon;
grant execute on function public.create_post(uuid, text, public.post_category, text, boolean, text) to authenticated;

-- Update get_feed to include custom_category
drop function if exists public.get_feed(uuid, text, public.post_category, int, int);

create or replace function public.get_feed(
  p_community_id uuid,
  p_sort text default 'new',
  p_category public.post_category default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid,
  community_id uuid,
  body text,
  category public.post_category,
  custom_category text,
  photo_path text,
  is_anonymous boolean,
  status public.post_status,
  urgency public.urgency_level,
  score integer,
  my_vote smallint,
  created_at timestamptz,
  author_name text,
  is_mine boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit int := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not public.is_active_member(p_community_id) then
    raise exception 'Active community membership required' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.community_id,
    p.body,
    p.category,
    p.custom_category,
    p.photo_path,
    p.is_anonymous,
    p.status,
    p.urgency,
    p.score,
    v.value as my_vote,
    p.created_at,
    case
      when p.is_anonymous then null::text
      else pr.full_name
    end as author_name,
    (pa.author_id = v_user_id) as is_mine
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  left join public.profiles pr on pr.id = pa.author_id
  left join public.votes v on v.post_id = p.id and v.user_id = v_user_id
  where p.community_id = p_community_id
    and (p_category is null or p.category = p_category)
  order by
    case when p_sort = 'top' then p.score else null end desc nulls last,
    p.created_at desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_feed(uuid, text, public.post_category, int, int) from public, anon;
grant execute on function public.get_feed(uuid, text, public.post_category, int, int) to authenticated;

-- Update get_post to include custom_category
drop function if exists public.get_post(uuid);

create or replace function public.get_post(p_post_id uuid)
returns table (
  id uuid,
  community_id uuid,
  body text,
  category public.post_category,
  custom_category text,
  photo_path text,
  is_anonymous boolean,
  status public.post_status,
  urgency public.urgency_level,
  score integer,
  my_vote smallint,
  created_at timestamptz,
  author_name text,
  is_mine boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_community_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.community_id
  into v_community_id
  from public.posts p
  where p.id = p_post_id;

  if v_community_id is null or not public.is_active_member(v_community_id) then
    raise exception 'Not authorized to view this post' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.community_id,
    p.body,
    p.category,
    p.custom_category,
    p.photo_path,
    p.is_anonymous,
    p.status,
    p.urgency,
    p.score,
    v.value as my_vote,
    p.created_at,
    case
      when p.is_anonymous then null::text
      else pr.full_name
    end as author_name,
    (pa.author_id = v_user_id) as is_mine
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  left join public.profiles pr on pr.id = pa.author_id
  left join public.votes v on v.post_id = p.id and v.user_id = v_user_id
  where p.id = p_post_id;
end;
$$;

revoke execute on function public.get_post(uuid) from public, anon;
grant execute on function public.get_post(uuid) to authenticated;

-- Update get_community_updates to include post_custom_category
drop function if exists public.get_community_updates(uuid, int, int);

create or replace function public.get_community_updates(
  p_community_id uuid,
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  update_id uuid,
  post_id uuid,
  new_status public.post_status,
  note text,
  resolution_photo_path text,
  created_at timestamptz,
  post_snippet text,
  post_category public.post_category,
  post_custom_category text,
  post_photo_path text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit int := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_active_member(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select
    u.id as update_id,
    u.post_id,
    u.new_status,
    u.note,
    u.resolution_photo_path,
    u.created_at,
    left(p.body, 140) as post_snippet,
    p.category as post_category,
    p.custom_category as post_custom_category,
    p.photo_path as post_photo_path
  from public.post_updates u
  join public.posts p on p.id = u.post_id
  where u.community_id = p_community_id
  order by u.created_at desc, u.id desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_community_updates(uuid, int, int) from public, anon;
grant execute on function public.get_community_updates(uuid, int, int) to authenticated;

-- Update get_admin_queue to include custom_category
drop function if exists public.get_admin_queue(uuid, text, int, int);

create or replace function public.get_admin_queue(
  p_community_id uuid,
  p_filter text default 'open',
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid,
  body text,
  category public.post_category,
  custom_category text,
  photo_path text,
  is_anonymous boolean,
  status public.post_status,
  urgency public.urgency_level,
  score integer,
  created_at timestamptz,
  author_id uuid,
  author_name text,
  author_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_filter text := coalesce(p_filter, 'open');
  v_limit int := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_community_admin(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if v_filter not in ('open', 'all', 'pending', 'under_review', 'in_progress', 'resolved', 'rejected') then
    raise exception 'Invalid filter' using errcode = '22023';
  end if;

  return query
  select
    p.id,
    p.body,
    p.category,
    p.custom_category,
    p.photo_path,
    p.is_anonymous,
    p.status,
    p.urgency,
    p.score,
    p.created_at,
    pa.author_id,
    pr.full_name as author_name,
    au.email::text as author_email
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  left join public.profiles pr on pr.id = pa.author_id
  left join auth.users au on au.id = pa.author_id
  where p.community_id = p_community_id
    and (
      v_filter = 'all'
      or (v_filter = 'open' and p.status in ('pending'::public.post_status, 'under_review'::public.post_status, 'in_progress'::public.post_status))
      or p.status::text = v_filter
    )
  order by p.score desc, p.created_at desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_admin_queue(uuid, text, int, int) from public, anon;
grant execute on function public.get_admin_queue(uuid, text, int, int) to authenticated;

-- Update get_admin_post to include custom_category
drop function if exists public.get_admin_post(uuid);

create or replace function public.get_admin_post(p_post_id uuid)
returns table (
  id uuid,
  body text,
  category public.post_category,
  custom_category text,
  photo_path text,
  is_anonymous boolean,
  status public.post_status,
  urgency public.urgency_level,
  score integer,
  created_at timestamptz,
  author_id uuid,
  author_name text,
  author_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_community_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.community_id
  into v_community_id
  from public.posts p
  where p.id = p_post_id;

  if v_community_id is null or not public.is_community_admin(v_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.body,
    p.category,
    p.custom_category,
    p.photo_path,
    p.is_anonymous,
    p.status,
    p.urgency,
    p.score,
    p.created_at,
    pa.author_id,
    pr.full_name as author_name,
    au.email::text as author_email
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  left join public.profiles pr on pr.id = pa.author_id
  left join auth.users au on au.id = pa.author_id
  where p.id = p_post_id;
end;
$$;

revoke execute on function public.get_admin_post(uuid) from public, anon;
grant execute on function public.get_admin_post(uuid) to authenticated;
