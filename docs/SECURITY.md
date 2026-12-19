# Security Model & Threat Summary

CommunityConnect isolates every community in Postgres using Row-Level Security (RLS) and `SECURITY DEFINER` RPCs rather than relying on client-side checks.

## Roles & Visibility

| Data / Action | Outsider / Pending | Active Member | Community Admin (single per community) |
| --- | --- | --- | --- |
| Community metadata | Own pending row only | Active communities | Own administered + joined communities |
| Invite code (`COMM-XXXX`) | Never | Never | Read, copy, share, QR, regenerate |
| Posts & feed (`get_feed`, `get_post`) | Denied | Own active community | Own active community |
| Real author of anonymous post | Never | Never | Yes (`get_admin_queue` / `get_admin_post` only) |
| Other members' votes | Never | Never | Never (`votes` are private per user) |
| Member emails (`get_members`) | Never | Never | Yes (for that community only) |
| Status updates & spam deletion | Never | Read updates only | Create updates, set urgency, delete posts |
| Resolution photo uploads | Never | Read only | Upload & delete inside own community folder |
| Notifications | Own rows only | Own rows only | Own rows only |

## Anonymity Design

Postgres RLS filters rows, not columns. To prevent any member from reading an anonymous post's author through direct selects, joins, or RPCs:

- `public.posts` deliberately has **no author or user column**.
- Author identity lives exclusively in `public.post_authors` (`post_id`, `author_id`), readable only by the author (`author_id = auth.uid()`) or the community Admin.
- Member-facing RPCs (`get_feed`, `get_post`, `get_post_updates`, `get_community_updates`) always return `author_name = NULL` for anonymous posts — even to the author and the Admin.
- Real author name and email are returned **only** by `get_admin_queue` and `get_admin_post`, both of which verify `is_community_admin` inside the function.
- Notification messages never include author names, emails, or anonymity flags.
- Photos are resized and re-encoded as fresh JPEGs (`exif: false`, max 1280 px, quality `0.7`, max 5 MB) to strip EXIF/GPS metadata client-side before upload.

## Rate Limits & Hardening

- **Invite code brute-force protection**: Failed `join_by_code` attempts are recorded in `public.join_attempts` (RLS enabled, no policies). After **5 failed attempts within 15 minutes**, all attempts — including valid codes — are rejected with `"Too many attempts. Please try again later."` Attempts older than 1 day are pruned automatically.
- **Posting rate limit**: `create_post` enforces a maximum of **10 posts per user per community per hour** (`"Posting limit reached. Please try again later."`).
- **Database audit**: `supabase/tests/phase10_audit.sql` verifies RLS coverage, absence of `USING (true)` policies, empty `search_path` on all `SECURITY DEFINER` functions, strict `anon`/`authenticated` `EXECUTE` allow-lists, no author/user columns on `posts`, private `post-photos` bucket, and zero `anon` table grants/policies.
- **Client error boundary**: `src/lib/errors.ts` maps all Auth, PostgREST, and network errors to safe, non-leaky messages. `AppErrorBoundary` and Expo Router's `ErrorBoundary` suppress stack traces outside `__DEV__`.

## Secrets Handling

- Only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` exist in the app bundle (read lazily via `src/lib/env.ts`).
- The `service_role` key is never stored in the app, `.env.example`, docs, or git history.
- `.env` is git-ignored. `src/lib/logger.ts` prints only in `__DEV__`, and committed code avoids `console.log` and never logs emails, tokens, passwords, OTP codes, invite codes, post bodies, storage paths, or notification messages.

## Known Limitations

- **Single Admin sees everything by design**: The community Admin can always see the real name and Gmail of anonymous post authors and all member emails.
- **Invite codes can be forwarded**: Anyone holding a valid `COMM-XXXX` code can join immediately until the Admin regenerates it.
- **Shared community photo visibility**: The `post-photos` bucket is private, but any active member of a community can view signed URLs for photos under that community's `/posts/` and `/resolutions/` folders.
- **In-app notifications only**: No remote push notifications or transactional emails are sent (Expo Go does not support remote push without custom credentials/dev builds).
- **Orphaned resolution photo on rare RPC failure**: Because storage `DELETE` is restricted to post deletion (not upload rollback), if `admin_update_post` fails after a resolution photo finishes uploading, the client surfaces the error without logging the path.
