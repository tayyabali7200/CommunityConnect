# RPC & Database API Reference

Every client-callable RPC is a `SECURITY DEFINER` Postgres function with `set search_path = ''`, rejecting `auth.uid() IS NULL`, revoked from `public` and `anon`, and granted only to `authenticated`.

## Internal RLS Helpers (Callable by `authenticated` for RLS policies)

| Function | Parameters | Returns | Purpose |
| --- | --- | --- | --- |
| `is_active_member` | `cid uuid` | `boolean` | True if caller has an `active` membership in `cid` |
| `is_community_admin` | `cid uuid` | `boolean` | True if caller is the `active` `admin` of `cid` |

## Communities (`0002`, `0008`)

| RPC | Parameters | Returns | Who may call |
| --- | --- | --- | --- |
| `create_community` | `p_name text`, `p_description text default null` | `uuid` (new community id) | Any authenticated user |
| `search_communities` | `p_query text` | `table(id uuid, name text, description text)` (max 20; empty if `< 2` chars) | Any authenticated user |
| `join_by_code` | `p_code text` | `uuid` (community id, or **`NULL`** if code does not exist) | Any authenticated user (rate-limited: 5 failed attempts / 15 min) |
| `request_to_join` | `p_community_id uuid` | `void` | Any authenticated user (idempotent if pending; errors if already active) |

## Posts & Feed (`0003`, `0004`, `0008`)

| RPC | Parameters | Returns | Who may call |
| --- | --- | --- | --- |
| `create_post` | `p_community_id uuid`, `p_body text`, `p_category post_category`, `p_photo_path text default null`, `p_is_anonymous boolean default false` | `uuid` (new post id) | Active members (rate-limited: 10 posts / hr / community) |
| `get_feed` | `p_community_id uuid`, `p_sort text default 'new'`, `p_category post_category default null`, `p_limit int default 20`, `p_offset int default 0` | `table(id, community_id, body, category, photo_path, is_anonymous, status, urgency, score, my_vote, created_at, author_name, is_mine)` (`limit <= 50`; `author_name` is always `NULL` when anonymous) | Active members |
| `get_post` | `p_post_id uuid` | Same columns as `get_feed` | Active members |

## Voting (`0004`)

| RPC | Parameters | Returns | Who may call |
| --- | --- | --- | --- |
| `cast_vote` | `p_post_id uuid`, `p_value smallint` (`-1`, `0` remove, `1`) | `table(score integer, my_vote smallint)` | Active members (generic `"Post not found"` otherwise) |

## Admin Workflow & Updates (`0005`)

| RPC | Parameters | Returns | Who may call |
| --- | --- | --- | --- |
| `admin_update_post` | `p_post_id uuid`, `p_new_status post_status`, `p_note text default null`, `p_resolution_photo_path text default null`, `p_urgency urgency_level default null`, `p_clear_urgency boolean default false` | `uuid` (update id, or `NULL` for urgency-only change) | Community Admin only |
| `get_post_updates` | `p_post_id uuid` | `table(id, new_status, note, resolution_photo_path, admin_name, created_at)` (oldest first) | Active members |
| `get_community_updates` | `p_community_id uuid`, `p_limit int default 20`, `p_offset int default 0` | `table(update_id, post_id, new_status, note, resolution_photo_path, created_at, post_snippet, post_category, post_photo_path)` (newest first; `limit <= 50`) | Active members |
| `get_admin_queue` | `p_community_id uuid`, `p_filter text default 'open'`, `p_limit int default 20`, `p_offset int default 0` | `table(id, body, category, photo_path, is_anonymous, status, urgency, score, created_at, author_id, author_name, author_email)` (score desc, created_at desc; `limit <= 50`) | Community Admin only |
| `get_admin_post` | `p_post_id uuid` | Same columns as `get_admin_queue` | Community Admin only |

## Members, Invites, Stats & Deletion (`0006`)

| RPC | Parameters | Returns | Who may call |
| --- | --- | --- | --- |
| `get_members` | `p_community_id uuid` | `table(user_id, full_name, email, role, status, created_at)` (pending first, then `created_at`) | Community Admin only |
| `approve_member` | `p_community_id uuid`, `p_user_id uuid` | `void` (only `pending` rows) | Community Admin only |
| `remove_member` | `p_community_id uuid`, `p_user_id uuid` | `void` (refuses self/admin) | Community Admin only |
| `admin_regenerate_invite_code` | `p_community_id uuid` | `text` (new `COMM-XXXX` code; old code invalidated immediately) | Community Admin only |
| `get_community_stats` | `p_community_id uuid` | `table(total_issues int, resolved_count int, resolved_percent int, avg_resolution_hours numeric)` | Active members |
| `admin_delete_post` | `p_post_id uuid` | `text[]` (storage paths to remove client-side) | Community Admin only |

## Notifications (`0007`)

| RPC | Parameters | Returns | Who may call |
| --- | --- | --- | --- |
| `get_notifications` | `p_limit int default 20`, `p_offset int default 0` | `table(id, community_id, community_name, post_id, type, message, read_at, created_at)` (newest first; `limit <= 50`) | Caller only |
| `get_unread_count` | *(none)* | `integer` | Caller only |
| `mark_notification_read` | `p_id uuid` | `void` (silent no-op for missing or other users' rows) | Caller only |
| `mark_all_notifications_read` | *(none)* | `void` | Caller only |

## Trigger Functions (Non-callable by clients)

`handle_new_user`, `apply_vote_delta`, `notify_on_post_update`, `notify_on_membership_approved`, `notify_on_membership_removed` — execute privileges are revoked from `public`, `anon`, and `authenticated`.
