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

## Auth Flow (Phase 3)

- **Error boundary**: `src/lib/errors.ts` defines `AppError` and `toAppError()`, mapping Supabase Auth and network failures to safe, non-leaky user messages without exposing raw server details, emails, or tokens.
- **Validation & API layering**: `src/features/auth/schemas.ts` enforces Gmail-only (`@gmail.com`) normalized emails, strong passwords (8+ chars with a letter and a number), 2–60 char names, and 6-digit numeric OTPs. `src/features/auth/api.ts` is the only feature module calling `supabase.auth` (plus reading the caller's row in `profiles`); `src/features/auth/hooks.ts` exposes TanStack Query mutations and `useProfile`.
- **Signup & OTP verification**: `signUp` registers with `full_name` in user metadata (triggering `handle_new_user()` in Postgres) and routes to `/(auth)/verify-otp`, where `verifySignupOtp` confirms the 6-digit email code and establishes the persisted session. Unconfirmed logins automatically resend the code and redirect to `verify-otp`.
- **Password recovery**: `forgot-password` calls `requestPasswordReset` (always displaying the same neutral confirmation regardless of account existence) and routes to `/(auth)/reset-password`. Submitting verifies the recovery OTP (`PASSWORD_RECOVERY`, setting `isRecovering = true` so the auth guard keeps the user on `reset-password`), calls `updatePassword`, signs out (clearing `isRecovering` and the TanStack Query cache), and returns to `/(auth)/login`.
- **Session persistence & route guards**: `SessionProvider` restores the persisted `AsyncStorage` session via `supabase.auth.getSession()` and subscribes to `onAuthStateChange` (clearing the TanStack Query cache on `SIGNED_OUT`). `app/_layout.tsx` waits for both `AnimatedSplash` and `isLoading` before routing to `/(app)/(tabs)/feed` or `/(auth)/login`, while `app/(app)/_layout.tsx` and `app/(auth)/_layout.tsx` enforce access guards with `<Redirect />`.

## Posts, Anonymity & Photos (Phase 5)

- **Separate author identity (`post_authors`)**: Because Postgres RLS filters rows rather than columns, `public.posts` has NO author or user column of any kind (`body` 10–500 chars, `category`, `photo_path`, `is_anonymous`, `status`, `urgency`, `score`, `created_at`, `resolved_at`). Author identity lives exclusively in `public.post_authors` (`post_id`, `author_id`), readable only by the author (`author_id = auth.uid()`) or that community's Admin (`is_community_admin`). Direct inserts, updates, and deletes are blocked on both tables.
- **RPC-only feeds & anonymity guarantee**: Writes and reads go through `SECURITY DEFINER` RPCs (`set search_path = ''`, requiring `is_active_member`):
  - `create_post`: atomically inserts into `posts` and `post_authors`, rejecting any `photo_path` that does not start with `<community_id>/posts/`.
  - `get_feed` and `get_post`: return `author_name` only when `is_anonymous` is `false`; for anonymous posts `author_name` is always `NULL` for **every** caller (including the author and Admin; Admin identity lookup belongs in a separate later-phase RPC). `is_mine` is computed only for the caller. `my_vote` returns `null::smallint` until Phase 6. `get_feed` caps `p_limit` at 50.
  - On the client, `getDisplayAuthor(post)` enforces `"Anonymous Member"` whenever `is_anonymous` is `true`, even if a name were ever supplied.
- **Photo path convention & storage RLS**: Issue photos are stored in the private Supabase Storage bucket `post-photos` (`public = false`, JPEG only, 5 MB max) under `<community_id>/posts/<uuid>.jpg`. Before uploading, `src/features/posts/photo.ts` resizes images to at most 1280px on the longest side and re-encodes to JPEG at quality `0.7` via `expo-image-manipulator` with `exif: false` from the picker so EXIF/GPS metadata is stripped client-side. `storage.objects` INSERT/SELECT policies validate the path against a full UUID regex **before** casting the first segment to `uuid` and checking `is_active_member`, preventing malformed path cast errors and cross-community reads/writes. The app fetches 1-hour signed URLs (`createSignedUrls`), cached for ~50 minutes by `usePhotoUrl`.

## Voting (Phase 6)

- **Private votes (`votes`)**: `public.votes` (`post_id`, `user_id`, `value` in `(-1, 1)`, `created_at`, primary key `(post_id, user_id)`) has RLS enabled with a single `SELECT` policy (`user_id = (select auth.uid())`) and no direct `INSERT`, `UPDATE`, or `DELETE` policies for clients. No member or Admin can see who voted or how others voted.
- **RPC-only writes (`cast_vote`)**: `cast_vote(p_post_id, p_value)` (`SECURITY DEFINER`, `set search_path = ''`, authenticated-only) accepts `-1`, `1`, or `0` (remove). If the post does not exist or the caller is not an active member of its community, it raises the same generic `"Post not found"` error so post existence is not leaked across communities.
- **Trigger-maintained score (`apply_vote_delta`)**: An `AFTER INSERT OR UPDATE OR DELETE` trigger on `public.votes` atomically applies `score = score + delta` on `public.posts` (never recounting), ensuring `posts.score` always matches `SUM(votes.value)`.
- **Feed & detail reads**: `get_feed` and `get_post` keep their exact Phase 5 signatures and anonymity rules (anonymous `author_name` remains `NULL` for everyone) and left-join the caller's own row in `votes` to populate `my_vote`.
- **Optimistic UI & sorting**: `useVote(communityId)` optimistically updates every cached feed variant (`['feed', communityId, ...]`) and the post detail cache (`['post', postId]`), rolls back only the affected post on error, and reconciles with server-returned `{ score, my_vote }` without refetching whole feeds. `SortToggle` switches between `'new'` (default `"Newest"`) and `'top'` (`"Top Voted"`), combining with category filters and scrolling back to the top.

## Admin Workflow and Status Rules (Phase 7)

- **Official updates table (`post_updates`)**: Stores `post_id`, `community_id`, `admin_id`, `new_status`, `note` (<= 500 chars), optional `resolution_photo_path`, and `created_at`. Active members can `SELECT` rows for their community; direct client writes are revoked.
- **Status transition state machine (`admin_update_post`)**:
  - `pending` → `under_review` | `in_progress` | `resolved` | `rejected`
  - `under_review` → `in_progress` | `resolved` | `rejected`
  - `in_progress` → `resolved` | `rejected`
  - `resolved` and `rejected` are final (no further updates).
  - Note-only or urgency-only updates are allowed on non-final posts; no-op calls are rejected. Urgency-only changes update `posts.urgency` and return `NULL` without creating a `post_updates` row.
  - Rejections require a non-empty note. Resolution photos are optional, allowed only when setting `resolved`, and must match `<community_id>/resolutions/<uuid>.jpg`.
- **Resolution photos**: Stored in the private `post-photos` bucket. Only the community Admin can `INSERT` under `<community_id>/resolutions/`; `post_photos_select_active_member` was updated in `0005` so active members can read both `/posts/` and `/resolutions/` inside their own community folder (always regex-checked before casting the first segment to `uuid`).
- **Member-facing updates**: `get_post_updates` (oldest first) powers the post detail `UpdateTimeline`, and `get_community_updates` (newest first, capped at 50, with 140-char `post_snippet`) powers the member `"Admin Actions & Updates"` tab with `BeforeAfterCard`.

## What Admins Can See

- **Admin-only identity RPCs (`get_admin_queue` and `get_admin_post`)**: Verify `is_community_admin` inside the `SECURITY DEFINER` function (raising `"Not allowed"` for non-admins or missing posts) and return real `author_id`, `author_name` (`profiles.full_name`), and `author_email` (`auth.users.email`), including on anonymous posts.
- **Member anonymity remains intact**: No author identity is ever added to `posts`, `get_feed`, `get_post`, `get_post_updates`, or `get_community_updates`. Members continue to see `"Anonymous Member"` and `author_name = NULL` on anonymous posts.

## Members and Invites (Phase 8)

- **Member management RPCs (admin only)**: `get_members` returns pending requests first, then active members ordered by `created_at` (emails come from `auth.users.email` and are never exposed to non-admins). `approve_member` promotes only `pending` rows to `active`. `remove_member` deletes a `memberships` row (rejecting pending requests or removing active members) while refusing to remove the Admin or the caller; past posts and votes remain intact.
- **Invite sharing & QR rotation**: Invite codes (`COMM-XXXX`, alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) remain readable only by the Admin via `community_invites`. `admin_regenerate_invite_code` atomically replaces the code so the old code stops working immediately. The Invite screen renders the exact code string as a QR code (`react-native-qrcode-svg`), with copy (`expo-clipboard`) and share actions. The Join screen's `QrScannerModal` (`expo-camera`, QR-only) validates scans via `normalizeInviteCode` and `isValidInviteCode` before submitting through `joinByCode`.

## Stats (Phase 8)

- **`get_community_stats(p_community_id)`**: Active members only. Returns `total_issues`, `resolved_count`, `resolved_percent` (`round(100 * resolved / total)`, `0` when empty), and `avg_resolution_hours` (average of `resolved_at - created_at` in hours over resolved posts, `NULL` when none are resolved).
- **UI banner**: `StatsBanner` displays `"Issues reported"`, `"Resolved"`, and `"Avg. resolution time"` (formatted by `src/utils/formatDuration.ts`) at the top of both the Feed and the Admin Dashboard, hiding gracefully if the query fails. Keyed by community id and invalidated after `admin_update_post` and `admin_delete_post`.

## Deleting Posts (Phase 8)

- **`admin_delete_post(p_post_id)`**: Admin only. Collects the post's `photo_path` and every non-null `resolution_photo_path` from `post_updates` before deleting the post (cascading to `post_authors`, `votes`, and `post_updates`) and returns those storage paths to the client without touching `storage.objects`.
- **Storage cleanup**: A `DELETE` policy (`post_photos_delete_admin`) on `storage.objects` lets only the community's active Admin delete objects matching `<community_id>/(posts|resolutions)/<file>.jpg` (regex validated before UUID cast). The client removes returned paths after the RPC succeeds; storage removal failures surface a warning without logging paths or reverting the DB deletion.

## Notifications (Phase 9)

- **Recipients & anonymity**:
  - On `post_updates` INSERT (`notify_on_post_update` trigger): notifies the post's author (looked up from `post_authors`, even when anonymous — sent only to that author) **and** every active member who upvoted (`votes.value = 1`). Never notifies the acting Admin, downvoters, non-voters, or removed/pending members. Deduplicated to one row per person even if the author upvoted their own post. Messages contain no author names, emails, or anonymity flags.
  - On `memberships` UPDATE (`pending → active`): inserts `membership_approved`.
  - On `memberships` DELETE (`role = 'member'`): inserts `membership_removed` (declined wording if old status was `pending`, removed wording if `active`).
  - Triggers guard inserts with `EXISTS` checks on `profiles` and `communities` so cascading deletes never fail.
- **RLS & RPCs**: `public.notifications` is added to the `supabase_realtime` publication with `SELECT`-only RLS (`user_id = (select auth.uid())`) and no direct client writes. `get_notifications`, `get_unread_count`, `mark_notification_read`, and `mark_all_notifications_read` operate strictly on the caller's rows.
- **Realtime & foreground fallback**: `RealtimeProvider` (inside `app/(app)/_layout.tsx`) subscribes to `postgres_changes` `INSERT` on `notifications` filtered by `user_id=eq.<id>`, invalidating notification, feed, post, updates, stats, and community caches as needed, displaying an auto-hiding `NotificationToast` (suppressed while the inbox is focused), and refetching unread count on `AppState` foreground resume.
- **Limits**: In-app only — no remote push notifications or emails are sent (Expo Go does not support remote push without custom credentials/dev builds).

## Performance & Polish (Phase 11)

- **Batched signed photo URLs**: `prefetchPhotoUrls` (in `src/features/posts/hooks.ts`) fetches all uncached signed URLs for a loaded page in **one** `createSignedUrls` call inside `useFeed`, `useAdminQueue`, and `useCommunityUpdates`, seeding each `['post-photo-url', path]` cache entry (~50 min staleTime) so `PostPhoto` and `BeforeAfterCard` avoid N+1 network requests.
- **List rendering**: `PostCard`, `AdminQueueRow`, and `NotificationItem` are wrapped in `React.memo` with a short fade-in animation. `FlatList`s use stable `useCallback` handlers, module-level separators, `initialNumToRender={8}`, `maxToRenderPerBatch={8}`, `windowSize={7}`, and primary-colored `RefreshControl` indicators.
- **WCAG AA contrast**: Darkened `textSecondary`, `danger`, `pending`, `inProgress`, `resolved`, `rejected`, `water_power`, `cleanliness`, and `infrastructure` solid tokens in `src/theme/colors.ts` so all text/tint combinations achieve `>= 5.1:1` contrast (AA requires `4.5:1`).






