# Manual QA Regression Checklist

Run on a physical Android phone via Expo Go or the preview APK before every release.

## Authentication
- [ ] Cold start shows native splash → animated splash (2.4–2.8 s) → Login (when signed out) or Feed (when signed in) with no white flash.
- [ ] Register rejects non-Gmail emails, weak passwords, and mismatched confirmation passwords.
- [ ] 6-digit email OTP verifies account and persists session across app restart.
- [ ] Wrong password shows friendly `"Incorrect email or password."` message.
- [ ] Forgot password shows neutral confirmation and reset OTP flow updates password cleanly.
- [ ] Logging out clears cached data and prevents navigating back to `(app)` routes.

## Communities
- [ ] Brand-new user sees Create/Join empty state on Feed, Create Post, and Admin Actions tabs.
- [ ] Admin A creates a community and receives a `COMM-XXXX` code.
- [ ] Member B joins via typed code (and lowercase 4-char suffix) and immediately sees the community header.
- [ ] Member C searches directory, sends join request, sees `"Pending"` badge, and cannot access feed until approved.
- [ ] Switching communities persists across app restart and never flashes another community's posts.

## Posting & Feed
- [ ] Submit disabled until trimmed body is 10–500 chars; whitespace-only rejected; emoji supported.
- [ ] Camera and gallery pickers work; denied permission shows clear message.
- [ ] Photos upload compressed (JPEG, EXIF stripped, < 5 MB) and load via batch-signed URLs (1 request per page).
- [ ] Anonymous toggle displays exact helper text; anonymous posts show `"Anonymous Member"` everywhere for members.
- [ ] Category filter chips, pull-to-refresh (primary spinner), and infinite scroll work smoothly with 60+ posts.
- [ ] Switching communities during an active photo upload still posts to the community selected at submit time.

## Voting & Sorting
- [ ] Upvote, downvote, switch direction (`±2`), and remove vote update optimistically and survive refresh.
- [ ] Rapid double-taps on a single post are ignored while pending.
- [ ] `"Top Voted"` sorts by score descending; `"Newest"` restores chronological order; sort changes scroll to top.

## Admin Workflow
- [ ] Non-admins cannot open `/(app)/admin/post/[id]`, `/admin/members`, or `/admin/invite`.
- [ ] Admin Dashboard ranks posts by score, shows urgency tags, real author name, and `"Anonymous to members"` badge.
- [ ] Admin Post Detail shows real author name + Gmail + privacy note for anonymous posts.
- [ ] Only allowed status transitions appear; final posts (`Resolved`/`Rejected`) show `"This issue is closed"`.
- [ ] Rejecting without a note is blocked; resolving/rejecting shows `"This can't be undone."` confirmation.
- [ ] Resolving with an After photo renders `BeforeAfterCard` on Member Updates and Post Detail (and falls back cleanly when Before photo is missing).
- [ ] Deleting a post removes DB row, votes, updates, and attempts storage cleanup.

## Members, Invites & Stats
- [ ] Pending badge count updates on Admin Dashboard `"Members"` button.
- [ ] Approving a request grants immediate access; rejecting removes the request.
- [ ] Removing an active member revokes access immediately (stale screen shows `"You no longer have access to this community."` and redirects to Switch); Admin's own row has no Remove button.
- [ ] Invite QR scans cleanly on another device; regenerating invalidates the old code immediately.
- [ ] `StatsBanner` displays accurate counts, `%`, and formatted avg. resolution time (shows `0`, `0%`, `-` when empty).

## Notifications & Realtime
- [ ] Admin status update triggers live toast banner and red bell badge on author & upvoter phones without refresh.
- [ ] Downvoters, non-voters, removed members, and the acting Admin receive zero post-update notifications.
- [ ] Author who self-upvoted receives exactly 1 notification containing no author name or email.
- [ ] `"Mark all as read"` clears unread count and dots; deleted post from old notification shows `"This post is no longer available."`.

## Isolation, Anonymity & Offline
- [ ] `supabase/tests/phase10_audit.sql` passes with `AUDIT PASSED`.
- [ ] 5 wrong invite codes lock `join_by_code` for 15 minutes (6th shows `"Too many attempts. Please try again later."` even with valid code).
- [ ] 11th post in 1 hour in the same community shows `"Posting limit reached. Please try again later."`.
- [ ] Airplane mode shows `OfflineHint` (`"You appear to be offline. Pull down to retry."`) without crashing.
- [ ] Larger system font sizes do not clip key action buttons or headers.
- [ ] `app/dev/styleguide.tsx` redirects outside `__DEV__`.
