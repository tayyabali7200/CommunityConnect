# CommunityConnect

**Connect. Communicate. Create Change.**

CommunityConnect is a cross-platform mobile app (Android & iOS) built with React Native, Expo, TypeScript, and Supabase for local communities (apartments, neighborhoods, colleges, civic groups). Members report local issues with optional photos and categories, vote to prioritize them, and track official actions taken by the community Admin. Members can post anonymously—other members never see the author's identity, while the community Admin always can.

## Features

- **Authentication**: Gmail + password signup/login, 6-digit email OTP verification, password reset via OTP, persisted sessions, route guards.
- **Communities**: Create communities (single Admin per community), join instantly via `COMM-XXXX` invite code or QR scan, request access via directory search, switch active communities.
- **Issue reporting & feed**: Text (10–500 chars), 5 color-coded categories, camera/gallery photo with client-side EXIF-stripping JPEG compression, anonymous posting toggle, paginated feed with batch-signed photo URLs.
- **Voting & sorting**: Atomic up/downvotes (`+1`, `-1`, switch, remove) with optimistic UI, `Top Voted` vs `Newest` sorting, category filters.
- **Admin dashboard & workflow**: Vote-ranked priority queue, real author name & Gmail view (including anonymous posts), urgency tags (`Low`/`Medium`/`High`), strict status state machine (`Pending → Under Review → In Progress → Resolved / Rejected`), required rejection notes, optional Before/After proof photos, spam deletion with storage cleanup.
- **Members, invites & stats**: Approve/reject join requests, remove members, copy/share/QR invite codes, one-tap code regeneration, community health stats banner.
- **In-app notifications**: Postgres triggers + Supabase Realtime live bell badge, toast banner, and inbox across all communities.
- **Hardening**: Join-code brute-force lockout (5 fails/15 min), posting rate limit (10/hr/community), read-only SQL security audit, `AppErrorBoundary`, offline hints, WCAG AA theme contrast.

## Screenshots

> Add real device screenshots under `docs/screenshots/` before final release.

| Feed | Create Post | Admin Dashboard | Before / After | Invite QR | Notifications |
| --- | --- | --- | --- | --- | --- |
| `docs/screenshots/feed.png` | `docs/screenshots/create.png` | `docs/screenshots/admin.png` | `docs/screenshots/before-after.png` | `docs/screenshots/invite-qr.png` | `docs/screenshots/notifications.png` |

## Tech Stack

- **Mobile**: React Native, Expo (SDK 58), Expo Router, TypeScript (`strict: true`), TanStack Query, Zod
- **Backend**: Supabase (Postgres, Auth, Storage, Realtime, Row-Level Security, `SECURITY DEFINER` RPCs)
- **Tooling**: ESLint (`expo lint`), Prettier, Jest (`jest-expo`), `@testing-library/react-native`, Supabase CLI

Exact pinned versions live in [`docs/VERSIONS.md`](docs/VERSIONS.md).

## Architecture

```mermaid
flowchart LR
  App["Expo App (Android / iOS)"] -->|Auth & RPCs (anon key)| SB["Supabase"]
  App -->|Realtime WebSocket| RT["Supabase Realtime"]
  App -->|Signed URLs / JPEG Uploads| ST["Storage: post-photos (private)"]
  SB --> RLS["Postgres + RLS + Triggers"]
  RLS --> DB["profiles / communities / memberships / posts / post_authors / votes / post_updates / notifications"]
  RLS --> RT
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/API.md`](docs/API.md), and [`docs/SECURITY.md`](docs/SECURITY.md) for full details.

## How Anonymity Works

Postgres RLS filters **rows**, not columns. To guarantee members can never leak an anonymous author:

1. `public.posts` contains **no author or user column**.
2. Author identity lives exclusively in `public.post_authors`, readable only by the author or that community's Admin.
3. Member-facing RPCs (`get_feed`, `get_post`, `get_post_updates`, `get_community_updates`) always return `author_name = NULL` for anonymous posts—even to the author and Admin.
4. Only admin-verified RPCs (`get_admin_queue`, `get_admin_post`) return real author name and email.
5. Client-side photo compression re-encodes fresh JPEGs (`exif: false`) to strip EXIF/GPS metadata.

## Getting Started (Windows / PowerShell)

### Prerequisites
- Node.js LTS (see `.nvmrc`) and npm
- Expo Go installed on your Android or iOS phone
- A free-tier [Supabase](https://supabase.com/) project

### Setup
1. **Clone and install dependencies:**
   ```powershell
   git clone <repo-url>
   cd CommunityConnect
   npm install
   ```
2. **Configure environment variables:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` from **Supabase Dashboard → Project Settings → API**. Never put the `service_role` key in `.env` or app code.
3. **Push database schema and generate types:**
   ```powershell
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npm run db:push -- --remote
   npm run gen:types
   ```
4. **Configure Supabase Auth email templates (required for 6-digit OTPs):**
   - **Authentication → Providers → Email**: enable **Confirm email** and set **Email OTP Length** to `6`.
   - **Authentication → Email Templates**: in both **Confirm signup** and **Reset password**, include `{{ .Token }}` so users receive the 6-digit code instead of a magic link.
5. **Run the app:**
   ```powershell
   npx expo start --clear
   ```
   Scan the QR code with Expo Go on your phone (add `--tunnel` if your phone cannot reach your PC over LAN).

*(Optional: load demo posts using [`supabase/demo_seed.sql`](supabase/demo_seed.sql) in the SQL Editor.)*

## Project Structure

```text
app/                # Expo Router screens (thin; no business logic)
src/
  components/       # Shared UI primitives, AnimatedSplash, AppErrorBoundary
  features/         # auth, communities, posts, votes, admin, notifications
  lib/              # env, supabase, queryClient, errors, logger
  theme/            # WCAG AA colors, spacing, typography
  types/            # Generated Supabase Database types
  utils/            # timeAgo, formatDuration
supabase/
  migrations/       # Numbered SQL schema migrations (0001..0008)
  tests/            # RLS test scripts + read-only phase10_audit.sql
  demo_seed.sql     # Manual, re-runnable demo data script (not a migration)
__tests__/          # Jest unit and component test suites
docs/               # ARCHITECTURE, API, SECURITY, TESTING, DEPLOYMENT, DEMO_SCRIPT, QA_CHECKLIST, VERSIONS, PROGRESS
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npx expo start` | Start Metro bundler for Expo Go |
| `npm run typecheck` | Run TypeScript strict check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`expo lint`) |
| `npm test` | Run Jest suite (`--watchAll=false`) |
| `npx expo-doctor` | Check Expo SDK dependency & config health |
| `npx expo export --platform android` | Verify Android production bundle |
| `npm run db:push -- --remote` | Push migrations to linked Supabase project |
| `npm run gen:types` | Regenerate `src/types/database.ts` |

## Testing & Deployment

- **Testing**: See [`docs/TESTING.md`](docs/TESTING.md), [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md), and [`supabase/tests/README.md`](supabase/tests/README.md).
- **Android APK Preview Build (EAS)**: See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- **Demo Walkthrough**: See [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).

## License

MIT — see [`LICENSE`](LICENSE) (if present) or repository license settings.
