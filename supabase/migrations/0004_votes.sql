-- Phase 6: Voting table, atomic score trigger, cast_vote RPC, and my_vote in feed/post RPCs

create table public.votes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  value smallint not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id),
  constraint votes_value_check check (value in (-1, 1))
);

create index votes_user_id_idx
  on public.votes (user_id);

alter table public.votes enable row level security;

-- Votes are private: users may only read their own rows; all writes go through cast_vote().
revoke all on public.votes from public, anon, authenticated;
grant select on public.votes to authenticated;

create policy "votes_select_own"
  on public.votes
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Trigger function: atomically maintains posts.score via delta updates (never recounts).
create or replace function public.apply_vote_delta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.posts
    set score = score + new.value
    where id = new.post_id;
    return null;
  elsif tg_op = 'UPDATE' then
    if new.value is distinct from old.value then
      update public.posts
      set score = score + (new.value - old.value)
      where id = new.post_id;
    end if;
    return null;
  elsif tg_op = 'DELETE' then
    update public.posts
    set score = score - old.value
    where id = old.post_id;
    return null;
  end if;
  return null;
end;
$$;

revoke execute on function public.apply_vote_delta() from public, anon, authenticated;

create trigger votes_apply_delta
  after insert or update or delete on public.votes
  for each row execute function public.apply_vote_delta();

-- RPC: cast_vote (p_value: -1, 1, or 0 to remove; hides cross-community post existence)
create or replace function public.cast_vote(
  p_post_id uuid,
  p_value smallint
)
returns table (
  score integer,
  my_vote smallint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_community_id uuid;
  v_score integer;
  v_my_vote smallint;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_value is null or p_value not in (-1, 0, 1) then
    raise exception 'Invalid vote value' using errcode = '22023';
  end if;

  select p.community_id
  into v_community_id
  from public.posts p
  where p.id = p_post_id;

  if v_community_id is null or not public.is_active_member(v_community_id) then
    raise exception 'Post not found' using errcode = 'P0002';
  end if;

  if p_value = 0 then
    delete from public.votes
    where post_id = p_post_id
      and user_id = v_user_id;
    v_my_vote := null::smallint;
  else
    insert into public.votes (post_id, user_id, value)
    values (p_post_id, v_user_id, p_value)
    on conflict (post_id, user_id) do update
      set value = excluded.value
      where public.votes.value is distinct from excluded.value;
    v_my_vote := p_value;
  end if;

  select p.score
  into v_score
  from public.posts p
  where p.id = p_post_id;

  return query select v_score, v_my_vote;
end;
$$;

revoke execute on function public.cast_vote(uuid, smallint) from public, anon;
grant execute on function public.cast_vote(uuid, smallint) to authenticated;

-- RPC: get_feed (identical to 0003 except my_vote comes from caller's row in votes)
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

-- RPC: get_post (identical to 0003 except my_vote comes from caller's row in votes)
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
