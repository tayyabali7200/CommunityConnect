# Testing Guide

CommunityConnect uses three testing layers: fast Jest unit/component tests, Postgres RLS/audit SQL scripts in Supabase, and manual Expo Go QA on a physical phone.

## 1. Automated Unit & Component Tests (Jest)

Run from the repository root in PowerShell:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
```

- **Type check**: `tsc --noEmit` (strict TypeScript).
- **Lint**: `expo lint` (ESLint + React Compiler rules).
- **Tests**: `jest --watchAll=false` with `jest-expo` and `@testing-library/react-native`. All Supabase calls are mocked; no live network or `.env` secrets are required.
- Key suites live under `__tests__/`: `env`, `ui`, `auth-schemas`, `auth-api`, `communities`, `posts`, `votes`, `admin`, `phase8`, `notifications`, and `hardening`.

## 2. Database RLS & Security Audit Scripts (Supabase SQL Editor)

After pushing migrations (`npm.cmd run db:push -- --remote`), run the SQL scripts in the order documented in [`supabase/tests/README.md`](../supabase/tests/README.md):

1. `phase2_rls.sql` → `NOTICE: ALL PHASE 2 TESTS PASSED`
2. `phase5_rls.sql` → `NOTICE: ALL PHASE 5 TESTS PASSED`
3. `phase6_rls.sql` → `NOTICE: ALL PHASE 6 TESTS PASSED`
4. `phase7_rls.sql` → `NOTICE: ALL PHASE 7 TESTS PASSED`
5. `phase8_rls.sql` → `NOTICE: ALL PHASE 8 TESTS PASSED`
6. `phase9_rls.sql` → `NOTICE: ALL PHASE 9 TESTS PASSED`
7. `phase10_audit.sql` → `NOTICE: AUDIT PASSED` (read-only audit; safe to re-run anytime)

Each `phase*_rls.sql` script is wrapped in `BEGIN ... ROLLBACK` so no test data persists.

## 3. Manual QA (Android Phone via Expo Go)

Start Metro with a clean cache:

```powershell
npx.cmd expo start --clear
```

Core flows to verify with at least two accounts (**Admin A** and **Member B**, plus an optional **Member C**):

- **Auth**: signup with Gmail + 6-digit email OTP, login, session persistence on restart, logout, password reset via OTP.
- **Communities**: create community, copy/share invite code, scan QR code, directory search + pending request, switch communities.
- **Posts & anonymity**: named and anonymous post creation with camera/gallery photo; verify B's anonymous post shows `"Anonymous Member"` to everyone in the Feed while Admin A sees real name & email inside the Admin Dashboard.
- **Voting & sorting**: upvote/downvote/switch/remove, optimistic updates, persistence across refresh, `"Top Voted"` vs `"Newest"`, category chips.
- **Admin workflow**: urgency tags, status transitions, required rejection note, `"Resolved"` with optional After photo + `BeforeAfterCard`, final states locked.
- **Members, stats & deletion**: approve/reject requests, remove member (access revoked immediately), regenerate invite code (old code fails), `StatsBanner` accuracy, spam post deletion (DB + Storage cleanup).
- **Notifications & Realtime**: live unread bell badge and toast banner without refresh when Admin A updates B's post; inbox pagination and `"Mark all as read"`.
- **Rate limits**: 5 wrong invite codes lock `join_by_code` for 15 minutes (6th attempt shows `"Too many attempts. Please try again later."` even with a valid code); 11th post in the same community within 1 hour shows `"Posting limit reached. Please try again later."`.
- **Offline & edge cases**: airplane mode shows `OfflineHint`; deleted post from an old notification shows `"This post is no longer available."`; removed member hitting a stale screen is redirected to Switch Community.
