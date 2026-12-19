-- Phase 8: Member management, invite code regeneration, community health stats, spam deletion,
-- and admin storage delete policy.

-- RPC: get_members (admin only; pending first, then created_at asc; exposes emails only to admin)
create or replace function public.get_members(p_community_id uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  role public.member_role,
  status public.member_status,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_community_admin(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select
    m.user_id,
    pr.full_name,
    au.email::text as email,
    m.role,
    m.status,
    m.created_at
  from public.memberships m
  left join public.profiles pr on pr.id = m.user_id
  left join auth.users au on au.id = m.user_id
  where m.community_id = p_community_id
  order by
    case when m.status = 'pending'::public.member_status then 0 else 1 end asc,
    m.created_at asc;
end;
$$;

-- RPC: approve_member (admin only; only pending memberships can be approved)
create or replace function public.approve_member(
  p_community_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_status public.member_status;
begin
  if v_caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_community_admin(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select m.status
  into v_status
  from public.memberships m
  where m.community_id = p_community_id
    and m.user_id = p_user_id
  for update;

  if v_status is null then
    raise exception 'Membership not found' using errcode = 'P0002';
  end if;

  if v_status <> 'pending'::public.member_status then
    raise exception 'Only pending requests can be approved' using errcode = '22023';
  end if;

  update public.memberships
  set status = 'active'::public.member_status
  where community_id = p_community_id
    and user_id = p_user_id;
end;
$$;

-- RPC: remove_member (admin only; rejects pending or removes active; refuses removing admin/self)
create or replace function public.remove_member(
  p_community_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_role public.member_role;
begin
  if v_caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_community_admin(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if p_user_id = v_caller_id then
    raise exception 'You cannot remove yourself' using errcode = '22023';
  end if;

  select m.role
  into v_role
  from public.memberships m
  where m.community_id = p_community_id
    and m.user_id = p_user_id
  for update;

  if v_role is null then
    raise exception 'Membership not found' using errcode = 'P0002';
  end if;

  if v_role = 'admin'::public.member_role then
    raise exception 'Cannot remove the community admin' using errcode = '22023';
  end if;

  delete from public.memberships
  where community_id = p_community_id
    and user_id = p_user_id;
end;
$$;

-- RPC: admin_regenerate_invite_code (admin only; replaces COMM-XXXX immediately)
create or replace function public.admin_regenerate_invite_code(p_community_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_old_code text;
  v_bytes bytea;
  v_code text;
  v_attempt int := 0;
  v_idx int;
begin
  if v_caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_community_admin(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select ci.code
  into v_old_code
  from public.community_invites ci
  where ci.community_id = p_community_id
  for update;

  loop
    v_attempt := v_attempt + 1;
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := 'COMM-';

    for v_idx in 0..3 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_idx) % 32) + 1, 1);
    end loop;

    if v_code is distinct from v_old_code then
      begin
        insert into public.community_invites (community_id, code)
        values (p_community_id, v_code)
        on conflict (community_id) do update
          set code = excluded.code;
        exit;
      exception
        when unique_violation then
          null;
      end;
    end if;

    if v_attempt >= 12 then
      raise exception 'Could not generate a unique invite code' using errcode = '23505';
    end if;
  end loop;

  return v_code;
end;
$$;

-- RPC: get_community_stats (active members only)
create or replace function public.get_community_stats(p_community_id uuid)
returns table (
  total_issues integer,
  resolved_count integer,
  resolved_percent integer,
  avg_resolution_hours numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
begin
  if v_caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_community_id is null or not public.is_active_member(p_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select
    count(*)::integer as total_issues,
    (count(*) filter (where p.status = 'resolved'::public.post_status))::integer as resolved_count,
    case
      when count(*) = 0 then 0
      else round(
        100.0 * (count(*) filter (where p.status = 'resolved'::public.post_status)) / count(*)
      )::integer
    end as resolved_percent,
    avg(extract(epoch from (p.resolved_at - p.created_at)) / 3600.0)
      filter (where p.status = 'resolved'::public.post_status and p.resolved_at is not null)
      as avg_resolution_hours
  from public.posts p
  where p.community_id = p_community_id;
end;
$$;

-- RPC: admin_delete_post (admin only; cascades DB rows and returns storage paths to delete client-side)
create or replace function public.admin_delete_post(p_post_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_community_id uuid;
  v_post_photo text;
  v_paths text[];
begin
  if v_caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.community_id, p.photo_path
  into v_community_id, v_post_photo
  from public.posts p
  where p.id = p_post_id
  for update;

  if v_community_id is null or not public.is_community_admin(v_community_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select coalesce(array_agg(u.resolution_photo_path), array[]::text[])
  into v_paths
  from public.post_updates u
  where u.post_id = p_post_id
    and u.resolution_photo_path is not null;

  if v_post_photo is not null then
    v_paths := array_append(v_paths, v_post_photo);
  end if;

  delete from public.posts
  where id = p_post_id;

  return coalesce(v_paths, array[]::text[]);
end;
$$;

revoke execute on function public.get_members(uuid) from public, anon;
grant execute on function public.get_members(uuid) to authenticated;

revoke execute on function public.approve_member(uuid, uuid) from public, anon;
grant execute on function public.approve_member(uuid, uuid) to authenticated;

revoke execute on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

revoke execute on function public.admin_regenerate_invite_code(uuid) from public, anon;
grant execute on function public.admin_regenerate_invite_code(uuid) to authenticated;

revoke execute on function public.get_community_stats(uuid) from public, anon;
grant execute on function public.get_community_stats(uuid) to authenticated;

revoke execute on function public.admin_delete_post(uuid) from public, anon;
grant execute on function public.admin_delete_post(uuid) to authenticated;

-- Storage: allow ONLY the community's active admin to delete /posts/ and /resolutions/ photos.
create policy "post_photos_delete_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'post-photos'
    and case
      when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(posts|resolutions)/[^/]+\.jpg$'
        then public.is_community_admin((split_part(name, '/', 1))::uuid)
      else false
    end
  );
