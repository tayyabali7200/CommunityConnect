-- Phase 2: Communities, memberships, invite codes, helper functions, RLS, and RPCs

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  admin_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint communities_name_length check (
    char_length(btrim(name)) >= 3 and char_length(name) <= 60
  ),
  constraint communities_description_length check (
    description is null or char_length(description) <= 280
  )
);

create table public.memberships (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  status public.member_status not null,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

-- Enforce single-admin-per-community invariant at the database level.
create unique index memberships_one_admin_per_community
  on public.memberships (community_id)
  where (role = 'admin'::public.member_role);

create index memberships_user_id_idx
  on public.memberships (user_id);

create table public.community_invites (
  community_id uuid primary key references public.communities (id) on delete cascade,
  code text unique not null,
  constraint community_invites_code_format check (
    code ~ '^COMM-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$'
  )
);

-- Membership helper functions (bypass RLS safely to avoid recursive policy lookups).
create or replace function public.is_active_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.community_id = cid
      and m.user_id = auth.uid()
      and m.status = 'active'::public.member_status
  );
$$;

create or replace function public.is_community_admin(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.community_id = cid
      and m.user_id = auth.uid()
      and m.role = 'admin'::public.member_role
      and m.status = 'active'::public.member_status
  );
$$;

revoke execute on function public.is_active_member(uuid) from public, anon;
grant execute on function public.is_active_member(uuid) to authenticated;

revoke execute on function public.is_community_admin(uuid) from public, anon;
grant execute on function public.is_community_admin(uuid) to authenticated;

-- Enable Row-Level Security on all community-scoped tables.
alter table public.communities enable row level security;
alter table public.memberships enable row level security;
alter table public.community_invites enable row level security;

-- Restrict direct table updates on communities to name and description only.
revoke update on public.communities from authenticated;
grant update (name, description) on public.communities to authenticated;

-- Communities policies (no INSERT policy; creation happens exclusively via create_community RPC).
create policy "communities_select_any_membership"
  on public.communities
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.memberships m
      where m.community_id = id
        and m.user_id = (select auth.uid())
    )
  );

create policy "communities_update_admin"
  on public.communities
  for update
  to authenticated
  using (public.is_community_admin(id))
  with check (public.is_community_admin(id) and admin_id = (select auth.uid()));

-- Memberships policies (no INSERT policy; joins happen exclusively via RPCs).
create policy "memberships_select_own_or_admin"
  on public.memberships
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_community_admin(community_id)
  );

create policy "memberships_update_admin"
  on public.memberships
  for update
  to authenticated
  using (public.is_community_admin(community_id))
  with check (
    public.is_community_admin(community_id)
    and (
      role = 'member'::public.member_role
      or user_id = (select auth.uid())
    )
  );

create policy "memberships_delete_admin"
  on public.memberships
  for delete
  to authenticated
  using (public.is_community_admin(community_id));

-- Community invites policies (readable only by the community's admin).
create policy "community_invites_select_admin"
  on public.community_invites
  for select
  to authenticated
  using (public.is_community_admin(community_id));

-- RPC: create_community
create or replace function public.create_community(
  p_name text,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_community_id uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
  v_attempt int := 0;
  v_idx int;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if char_length(v_name) < 3 or char_length(v_name) > 60 then
    raise exception 'Community name must be between 3 and 60 characters' using errcode = '22023';
  end if;

  if v_description is not null and char_length(v_description) > 280 then
    raise exception 'Community description must be 280 characters or fewer' using errcode = '22023';
  end if;

  insert into public.communities (name, description, admin_id)
  values (v_name, v_description, v_user_id)
  returning id into v_community_id;

  insert into public.memberships (community_id, user_id, role, status)
  values (v_community_id, v_user_id, 'admin'::public.member_role, 'active'::public.member_status);

  loop
    v_attempt := v_attempt + 1;
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := 'COMM-';

    for v_idx in 0..3 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_idx) % 32) + 1, 1);
    end loop;

    begin
      insert into public.community_invites (community_id, code)
      values (v_community_id, v_code);
      exit;
    exception
      when unique_violation then
        if v_attempt >= 10 then
          raise exception 'Could not generate a unique invite code' using errcode = '23505';
        end if;
    end;
  end loop;

  return v_community_id;
end;
$$;

-- RPC: search_communities (public directory metadata only, >= 2 chars)
create or replace function public.search_communities(p_query text)
returns table (
  id uuid,
  name text,
  description text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_query text := btrim(coalesce(p_query, ''));
  v_escaped text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if char_length(v_query) < 2 then
    return;
  end if;

  v_escaped := replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_');

  return query
  select c.id, c.name, c.description
  from public.communities c
  where c.name ilike '%' || v_escaped || '%' escape '\'
  order by c.name asc
  limit 20;
end;
$$;

-- RPC: join_by_code (instant active membership, idempotent)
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
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if v_code = '' then
    raise exception 'Invite code is required' using errcode = '22023';
  end if;

  select ci.community_id
  into v_community_id
  from public.community_invites ci
  where ci.code = v_code;

  if v_community_id is null then
    raise exception 'Invalid invite code' using errcode = 'P0002';
  end if;

  insert into public.memberships (community_id, user_id, role, status)
  values (v_community_id, v_user_id, 'member'::public.member_role, 'active'::public.member_status)
  on conflict (community_id, user_id) do update
    set status = 'active'::public.member_status
    where public.memberships.status = 'pending'::public.member_status;

  return v_community_id;
end;
$$;

-- RPC: request_to_join (pending membership from directory, idempotent if pending, errors if active)
create or replace function public.request_to_join(p_community_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing_status public.member_status;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (select 1 from public.communities c where c.id = p_community_id) then
    raise exception 'Community not found' using errcode = 'P0002';
  end if;

  select m.status
  into v_existing_status
  from public.memberships m
  where m.community_id = p_community_id
    and m.user_id = v_user_id;

  if v_existing_status = 'active'::public.member_status then
    raise exception 'Already an active member of this community' using errcode = '23505';
  end if;

  if v_existing_status = 'pending'::public.member_status then
    return;
  end if;

  insert into public.memberships (community_id, user_id, role, status)
  values (p_community_id, v_user_id, 'member'::public.member_role, 'pending'::public.member_status);
end;
$$;

revoke execute on function public.create_community(text, text) from public, anon;
grant execute on function public.create_community(text, text) to authenticated;

revoke execute on function public.search_communities(text) from public, anon;
grant execute on function public.search_communities(text) to authenticated;

revoke execute on function public.join_by_code(text) from public, anon;
grant execute on function public.join_by_code(text) to authenticated;

revoke execute on function public.request_to_join(uuid) from public, anon;
grant execute on function public.request_to_join(uuid) to authenticated;
