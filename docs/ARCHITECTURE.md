# Architecture Summary (Phase 2: Identity & Communities)

All database schema changes live in numbered files under `supabase/migrations/` and are pushed to the hosted Supabase project via `npm run db:push`. Per-community isolation is enforced in Postgres via Row-Level Security (RLS) on every table.

## Tables & Enums

- **`member_role` (`admin`, `member`)** and **`member_status` (`pending`, `active`)**: enums defining each user's role and approval state inside a community.
- **`profiles`**: 1-to-1 with `auth.users` (`id` primary key cascading on delete, `full_name`, `avatar_url`, `created_at`). Automatically populated on signup by the `handle_new_user()` trigger on `auth.users`.
- **`communities`**: community metadata (`id`, `name` 3–60 chars, `description` <= 280 chars, `admin_id` referencing `profiles`, `created_at`).
- **`memberships`**: join table keyed by `(community_id, user_id)` storing `role` and `status`. A partial unique index (`memberships_one_admin_per_community`) guarantees at most one `admin` per community.
- **`community_invites`**: maps each community (`community_id` primary key) to its unique `COMM-XXXX` invite code (alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, excluding look-alike characters).

## RPCs & Helper Functions

All helper functions and RPCs are `SECURITY DEFINER` with `set search_path = ''`. RPCs require a non-null `auth.uid()` and are granted only to `authenticated` (revoked from `public` and `anon`):

- **`is_active_member(cid)` / `is_community_admin(cid)`**: `STABLE` membership checks used in RLS policies without recursive policy evaluation.
- **`create_community(p_name, p_description)`**: creates a community, inserts the caller's active `admin` membership, and generates a unique `COMM-XXXX` invite code (retrying on collision).
- **`search_communities(p_query)`**: case-insensitive directory search returning `(id, name, description)` up to 20 rows for queries of at least 2 characters.
- **`join_by_code(p_code)`**: normalizes the invite code, validates it, and idempotently grants an `active` `member` membership (upgrading a `pending` request if present).
- **`request_to_join(p_community_id)`**: inserts a `pending` `member` request from the directory (idempotent if already `pending`; raises an error if already `active`).

## RLS Rules (Plain English)

- **`profiles`**: authenticated users can only read and update their own profile row.
- **`communities`**: authenticated users can read a community only if they have a membership row in it (pending or active). Only the community's Admin can update `name` and `description`. Direct table inserts are disallowed; creation goes through `create_community`.
- **`memberships`**: authenticated users can read their own membership rows, and Admins can read, approve/update, or remove any membership in communities they administer. Direct table inserts are disallowed; joins go through `join_by_code` or `request_to_join`.
- **`community_invites`**: only the community's Admin can read the invite code; members and outsiders see zero rows.
