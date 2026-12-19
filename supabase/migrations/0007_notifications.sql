-- Phase 9: In-app notifications, triggers on post_updates & memberships, Realtime, and RPCs

create type public.notification_type as enum (
  'status_changed',
  'admin_response',
  'membership_approved',
  'membership_removed'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  community_id uuid not null references public.communities (id) on delete cascade,
  post_id uuid null references public.posts (id) on delete cascade,
  type public.notification_type not null,
  message text not null,
  read_at timestamptz null,
  created_at timestamptz not null default now(),
  constraint notifications_message_length check (char_length(message) <= 200)
);

create index notifications_user_created_at_idx
  on public.notifications (user_id, created_at desc);

create index notifications_user_unread_idx
  on public.notifications (user_id)
  where (read_at is null);

create index notifications_community_id_idx
  on public.notifications (community_id);

create index notifications_post_id_idx
  on public.notifications (post_id)
  where (post_id is not null);

alter table public.notifications enable row level security;

-- Users can only read their own notifications; writes happen exclusively via triggers/RPCs.
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;

create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Enable Supabase Realtime delivery for INSERTs (filtered by SELECT RLS policy).
alter publication supabase_realtime add table public.notifications;

-- Trigger function: notify post author (even anonymous) and active upvoters on post_updates insert.
create or replace function public.notify_on_post_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev_status public.post_status;
  v_post_body text;
  v_snippet text;
  v_type public.notification_type;
  v_status_label text;
  v_message text;
begin
  if not exists (select 1 from public.communities c where c.id = new.community_id) then
    return null;
  end if;

  select p.body
  into v_post_body
  from public.posts p
  where p.id = new.post_id;

  if v_post_body is null then
    return null;
  end if;

  -- Determine previous status from the latest earlier update row, defaulting to 'pending'.
  select u.new_status
  into v_prev_status
  from public.post_updates u
  where u.post_id = new.post_id
    and u.id <> new.id
  order by u.created_at desc, u.id desc
  limit 1;

  v_prev_status := coalesce(v_prev_status, 'pending'::public.post_status);
  v_snippet := left(v_post_body, 40);

  if new.new_status <> v_prev_status then
    v_type := 'status_changed'::public.notification_type;
    v_status_label := case new.new_status
      when 'pending'::public.post_status then 'Pending'
      when 'under_review'::public.post_status then 'Under Review'
      when 'in_progress'::public.post_status then 'In Progress'
      when 'resolved'::public.post_status then 'Resolved'
      when 'rejected'::public.post_status then 'Rejected'
      else 'Updated'
    end;

    v_message := 'Update on "' || v_snippet || '": now ' || v_status_label || '.';
    if nullif(btrim(coalesce(new.note, '')), '') is not null then
      v_message := v_message || ' The admin left a note.';
    end if;
  else
    v_type := 'admin_response'::public.notification_type;
    v_message := 'The admin responded to "' || v_snippet || '".';
  end if;

  insert into public.notifications (user_id, community_id, post_id, type, message)
  select distinct
    r.user_id,
    new.community_id,
    new.post_id,
    v_type,
    left(v_message, 200)
  from (
    select pa.author_id as user_id
    from public.post_authors pa
    where pa.post_id = new.post_id
    union
    select v.user_id
    from public.votes v
    where v.post_id = new.post_id
      and v.value = 1
  ) r
  join public.memberships m
    on m.community_id = new.community_id
   and m.user_id = r.user_id
   and m.status = 'active'::public.member_status
  join public.profiles pr on pr.id = r.user_id
  where r.user_id <> new.admin_id;

  return null;
end;
$$;

revoke execute on function public.notify_on_post_update() from public, anon, authenticated;

create trigger post_updates_notify
  after insert on public.post_updates
  for each row execute function public.notify_on_post_update();

-- Trigger function: notify user when pending membership becomes active.
create or replace function public.notify_on_membership_approved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_community_name text;
begin
  if not exists (select 1 from public.profiles pr where pr.id = new.user_id) then
    return null;
  end if;

  select c.name
  into v_community_name
  from public.communities c
  where c.id = new.community_id;

  if v_community_name is null then
    return null;
  end if;

  insert into public.notifications (user_id, community_id, post_id, type, message)
  values (
    new.user_id,
    new.community_id,
    null,
    'membership_approved'::public.notification_type,
    left('You''re now a member of ' || v_community_name || '.', 200)
  );

  return null;
end;
$$;

revoke execute on function public.notify_on_membership_approved() from public, anon, authenticated;

create trigger memberships_notify_approved
  after update on public.memberships
  for each row
  when (
    old.status = 'pending'::public.member_status
    and new.status = 'active'::public.member_status
  )
  execute function public.notify_on_membership_approved();

-- Trigger function: notify member when their membership or pending request is deleted.
create or replace function public.notify_on_membership_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_community_name text;
  v_message text;
begin
  if not exists (select 1 from public.profiles pr where pr.id = old.user_id) then
    return null;
  end if;

  select c.name
  into v_community_name
  from public.communities c
  where c.id = old.community_id;

  if v_community_name is null then
    return null;
  end if;

  if old.status = 'pending'::public.member_status then
    v_message := 'Your request to join ' || v_community_name || ' was declined.';
  else
    v_message := 'You were removed from ' || v_community_name || '.';
  end if;

  insert into public.notifications (user_id, community_id, post_id, type, message)
  values (
    old.user_id,
    old.community_id,
    null,
    'membership_removed'::public.notification_type,
    left(v_message, 200)
  );

  return null;
end;
$$;

revoke execute on function public.notify_on_membership_removed() from public, anon, authenticated;

create trigger memberships_notify_removed
  after delete on public.memberships
  for each row
  when (old.role = 'member'::public.member_role)
  execute function public.notify_on_membership_removed();

-- RPC: get_notifications (caller's notifications across all communities, newest first, limit <= 50)
create or replace function public.get_notifications(
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid,
  community_id uuid,
  community_name text,
  post_id uuid,
  type public.notification_type,
  message text,
  read_at timestamptz,
  created_at timestamptz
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

  return query
  select
    n.id,
    n.community_id,
    c.name as community_name,
    n.post_id,
    n.type,
    n.message,
    n.read_at,
    n.created_at
  from public.notifications n
  left join public.communities c on c.id = n.community_id
  where n.user_id = v_user_id
  order by n.created_at desc, n.id desc
  limit v_limit
  offset v_offset;
end;
$$;

-- RPC: get_unread_count
create or replace function public.get_unread_count()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select count(*)::integer
  into v_count
  from public.notifications n
  where n.user_id = v_user_id
    and n.read_at is null;

  return coalesce(v_count, 0);
end;
$$;

-- RPC: mark_notification_read (silent no-op for missing or another user's id)
create or replace function public.mark_notification_read(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.notifications
  set read_at = now()
  where id = p_id
    and user_id = v_user_id
    and read_at is null;
end;
$$;

-- RPC: mark_all_notifications_read
create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.notifications
  set read_at = now()
  where user_id = v_user_id
    and read_at is null;
end;
$$;

revoke execute on function public.get_notifications(int, int) from public, anon;
grant execute on function public.get_notifications(int, int) to authenticated;

revoke execute on function public.get_unread_count() from public, anon;
grant execute on function public.get_unread_count() to authenticated;

revoke execute on function public.mark_notification_read(uuid) from public, anon;
grant execute on function public.mark_notification_read(uuid) to authenticated;

revoke execute on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;
