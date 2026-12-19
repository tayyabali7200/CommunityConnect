-- Phase 5: Posts, separated post_authors (anonymity guarantee), feed RPCs, and private photo storage

create type public.post_category as enum (
  'water_power',
  'security',
  'cleanliness',
  'infrastructure',
  'general'
);

create type public.post_status as enum (
  'pending',
  'under_review',
  'in_progress',
  'resolved',
  'rejected'
);

create type public.urgency_level as enum (
  'low',
  'medium',
  'high'
);

-- Deliberately contains NO author or user column so member SELECTs can never leak anonymous identity.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  body text not null,
  category public.post_category not null,
  photo_path text null,
  is_anonymous boolean not null default false,
  status public.post_status not null default 'pending'::public.post_status,
  urgency public.urgency_level null,
  score integer not null default 0,
  created_at timestamptz not null default now(),
  resolved_at timestamptz null,
  constraint posts_body_length check (
    char_length(btrim(body)) >= 10 and char_length(body) <= 500
  )
);

create index posts_community_created_at_idx
  on public.posts (community_id, created_at desc);

create index posts_community_score_created_at_idx
  on public.posts (community_id, score desc, created_at desc);

-- Author identity is isolated here and readable only by the author or that community's Admin.
create table public.post_authors (
  post_id uuid primary key references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id)
);

create index post_authors_author_id_idx
  on public.post_authors (author_id);

-- Enable Row-Level Security on both tables.
alter table public.posts enable row level security;
alter table public.post_authors enable row level security;

-- Lock down direct table access; writes happen exclusively via SECURITY DEFINER RPCs.
revoke all on public.posts from public, anon;
revoke all on public.post_authors from public, anon;
grant select on public.posts to authenticated;
grant select on public.post_authors to authenticated;

create policy "posts_select_active_member"
  on public.posts
  for select
  to authenticated
  using (public.is_active_member(community_id));

create policy "post_authors_select_own_or_admin"
  on public.post_authors
  for select
  to authenticated
  using (
    author_id = (select auth.uid())
    or exists (
      select 1
      from public.posts p
      where p.id = post_authors.post_id
        and public.is_community_admin(p.community_id)
    )
  );

-- RPC: create_post (atomically inserts into posts and post_authors)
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
  v_post_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not public.is_active_member(p_community_id) then
    raise exception 'Active community membership required' using errcode = '42501';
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

-- RPC: get_feed (author_name is NULL for anonymous posts for ALL callers, including author & admin)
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
    p.photo_path,
    p.is_anonymous,
    p.status,
    p.urgency,
    p.score,
    null::smallint as my_vote,
    p.created_at,
    case
      when p.is_anonymous then null::text
      else pr.full_name
    end as author_name,
    (pa.author_id = v_user_id) as is_mine
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  left join public.profiles pr on pr.id = pa.author_id
  where p.community_id = p_community_id
    and (p_category is null or p.category = p_category)
  order by
    case when p_sort = 'top' then p.score else null end desc nulls last,
    p.created_at desc
  limit v_limit
  offset v_offset;
end;
$$;

-- RPC: get_post (single post with identical anonymity and membership checks)
create or replace function public.get_post(p_post_id uuid)
returns table (
  id uuid,
  community_id uuid,
  body text,
  category public.post_category,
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
    p.photo_path,
    p.is_anonymous,
    p.status,
    p.urgency,
    p.score,
    null::smallint as my_vote,
    p.created_at,
    case
      when p.is_anonymous then null::text
      else pr.full_name
    end as author_name,
    (pa.author_id = v_user_id) as is_mine
  from public.posts p
  join public.post_authors pa on pa.post_id = p.id
  left join public.profiles pr on pr.id = pa.author_id
  where p.id = p_post_id;
end;
$$;

revoke execute on function public.create_post(uuid, text, public.post_category, text, boolean) from public, anon;
grant execute on function public.create_post(uuid, text, public.post_category, text, boolean) to authenticated;

revoke execute on function public.get_feed(uuid, text, public.post_category, int, int) from public, anon;
grant execute on function public.get_feed(uuid, text, public.post_category, int, int) to authenticated;

revoke execute on function public.get_post(uuid) from public, anon;
grant execute on function public.get_post(uuid) to authenticated;

-- Private Storage bucket for post photos (5 MB limit, JPEG only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-photos', 'post-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg'];

-- Storage policies: validate path regex via CASE BEFORE casting first segment to uuid.
create policy "post_photos_insert_active_member"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'post-photos'
    and case
      when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/posts/[^/]+\.jpg$'
        then public.is_active_member((split_part(name, '/', 1))::uuid)
      else false
    end
  );

create policy "post_photos_select_active_member"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'post-photos'
    and case
      when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/posts/[^/]+\.jpg$'
        then public.is_active_member((split_part(name, '/', 1))::uuid)
      else false
    end
  );
