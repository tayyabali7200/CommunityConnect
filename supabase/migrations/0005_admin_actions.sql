-- Phase 7: Admin dashboard, status workflow, post_updates, real author RPCs, and resolution photos

create table public.post_updates (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  community_id uuid not null references public.communities (id) on delete cascade,
  admin_id uuid not null references public.profiles (id),
  new_status public.post_status not null,
  note text null,
  resolution_photo_path text null,
  created_at timestamptz not null default now(),
  constraint post_updates_note_length check (note is null or char_length(note) <= 500)
);

create index post_updates_community_created_at_idx
  on public.post_updates (community_id, created_at desc);

create index post_updates_post_created_at_idx
  on public.post_updates (post_id, created_at asc);

create index post_updates_admin_id_idx
  on public.post_updates (admin_id);

alter table public.post_updates enable row level security;

-- Active members can read updates for their community; all writes go through admin_update_post().
revoke all on public.post_updates from public, anon, authenticated;
grant select on public.post_updates to authenticated;

create policy "post_updates_select_active_member"
  on public.post_updates
  for select
  to authenticated
  using (public.is_active_member(community_id));

-- RPC: admin_update_post (enforces status workflow, rejection note, resolution photo path, urgency)
create or replace function public.admin_update_post(
  p_post_id uuid,
  p_new_status public.post_status,
  p_note text default null,
  p_resolution_photo_path text default null,
  p_urgency public.urgency_level default null,
  p_clear_urgency boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_community_id uuid;
  v_current_status public.post_status;
  v_current_urgency public.urgency_level;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_res_photo text := nullif(btrim(coalesce(p_resolution_photo_path, '')), '');
  v_next_urgency public.urgency_level;
  v_status_changed boolean;
  v_urgency_changed boolean;
  v_update_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.community_id, p.status, p.urgency
  into v_community_id, v_current_status, v_current_urgency
  from public.posts p
  where p.id = p_post_id
  for update;

  if v_community_id is null or not public.is_community_admin(v_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if v_current_status in ('resolved'::public.post_status, 'rejected'::public.post_status) then
    raise exception 'This issue is already closed' using errcode = '22023';
  end if;

  if p_new_status is null then
    raise exception 'Invalid status transition' using errcode = '22023';
  end if;

  v_status_changed := (p_new_status <> v_current_status);

  if v_status_changed then
    if not (
      (v_current_status = 'pending'::public.post_status and p_new_status in ('under_review'::public.post_status, 'in_progress'::public.post_status, 'resolved'::public.post_status, 'rejected'::public.post_status))
      or (v_current_status = 'under_review'::public.post_status and p_new_status in ('in_progress'::public.post_status, 'resolved'::public.post_status, 'rejected'::public.post_status))
      or (v_current_status = 'in_progress'::public.post_status and p_new_status in ('resolved'::public.post_status, 'rejected'::public.post_status))
    ) then
      raise exception 'Invalid status transition' using errcode = '22023';
    end if;
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Note must be 500 characters or fewer' using errcode = '22023';
  end if;

  if p_new_status = 'rejected'::public.post_status and v_note is null then
    raise exception 'A note is required when rejecting a report' using errcode = '22023';
  end if;

  if v_res_photo is not null then
    if p_new_status <> 'resolved'::public.post_status then
      raise exception 'Resolution photo is only allowed when resolving' using errcode = '22023';
    end if;

    if v_res_photo !~ ('^' || v_community_id::text || '/resolutions/[^/]+\.jpg$')
      or v_res_photo like '%..%' then
      raise exception 'Invalid resolution photo path' using errcode = '22023';
    end if;
  end if;

  if coalesce(p_clear_urgency, false) then
    v_next_urgency := null::public.urgency_level;
    v_urgency_changed := (v_current_urgency is not null);
  elsif p_urgency is not null then
    v_next_urgency := p_urgency;
    v_urgency_changed := (v_current_urgency is distinct from p_urgency);
  else
    v_next_urgency := v_current_urgency;
    v_urgency_changed := false;
  end if;

  if not v_status_changed and v_note is null and not v_urgency_changed then
    raise exception 'No changes provided' using errcode = '22023';
  end if;

  update public.posts
  set status = p_new_status,
      urgency = v_next_urgency,
      resolved_at = case
        when p_new_status = 'resolved'::public.post_status then now()
        else resolved_at
      end
  where id = p_post_id;

  if v_status_changed or v_note is not null then
    insert into public.post_updates (
      post_id,
      community_id,
      admin_id,
      new_status,
      note,
      resolution_photo_path
    )
    values (
      p_post_id,
      v_community_id,
      v_user_id,
      p_new_status,
      v_note,
      v_res_photo
    )
    returning id into v_update_id;

    return v_update_id;
  end if;

  return null::uuid;
end;
$$;

-- RPC: get_post_updates (oldest first; active members only)
create or replace function public.get_post_updates(p_post_id uuid)
returns table (
  id uuid,
  new_status public.post_status,
  note text,
  resolution_photo_path text,
  admin_name text,
  created_at timestamptz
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
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    u.new_status,
    u.note,
    u.resolution_photo_path,
    pr.full_name as admin_name,
    u.created_at
  from public.post_updates u
  left join public.profiles pr on pr.id = u.admin_id
  where u.post_id = p_post_id
  order by u.created_at asc, u.id asc;
end;
$$;

-- RPC: get_community_updates (newest first; active members only; limit capped at 50)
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
    p.photo_path as post_photo_path
  from public.post_updates u
  join public.posts p on p.id = u.post_id
  where u.community_id = p_community_id
  order by u.created_at desc, u.id desc
  limit v_limit
  offset v_offset;
end;
$$;

-- RPC: get_admin_queue (admin only; reveals real author name and email including anonymous posts)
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

-- RPC: get_admin_post (admin only; reveals real author name and email for a single post)
create or replace function public.get_admin_post(p_post_id uuid)
returns table (
  id uuid,
  body text,
  category public.post_category,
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

revoke execute on function public.admin_update_post(uuid, public.post_status, text, text, public.urgency_level, boolean) from public, anon;
grant execute on function public.admin_update_post(uuid, public.post_status, text, text, public.urgency_level, boolean) to authenticated;

revoke execute on function public.get_post_updates(uuid) from public, anon;
grant execute on function public.get_post_updates(uuid) to authenticated;

revoke execute on function public.get_community_updates(uuid, int, int) from public, anon;
grant execute on function public.get_community_updates(uuid, int, int) to authenticated;

revoke execute on function public.get_admin_queue(uuid, text, int, int) from public, anon;
grant execute on function public.get_admin_queue(uuid, text, int, int) to authenticated;

revoke execute on function public.get_admin_post(uuid) from public, anon;
grant execute on function public.get_admin_post(uuid) to authenticated;

-- Storage policies: allow ONLY the community admin to upload resolution photos.
create policy "post_photos_insert_admin_resolution"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'post-photos'
    and case
      when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/resolutions/[^/]+\.jpg$'
        then public.is_community_admin((split_part(name, '/', 1))::uuid)
      else false
    end
  );

-- Phase 5 SELECT policy was scoped only to /posts/; replace it so active members can view /resolutions/ too.
drop policy if exists "post_photos_select_active_member" on storage.objects;

create policy "post_photos_select_active_member"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'post-photos'
    and case
      when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(posts|resolutions)/[^/]+\.jpg$'
        then public.is_active_member((split_part(name, '/', 1))::uuid)
      else false
    end
  );
