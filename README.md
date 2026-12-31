<div align="center">

<img src="assets/images/icon.png" alt="CommunityConnect logo" width="96" height="96" />

# CommunityConnect

**Connect. Communicate. Create Change.**

A cross-platform mobile app for apartments, neighborhoods, colleges, and civic groups to report local issues, vote on priorities, and track verified actions from their community Admin — with database-enforced anonymity.

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=000000)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3FCF8E?logo=supabase&logoColor=000000)](https://supabase.com/)
[![Tests](https://img.shields.io/badge/Tests-89%20passing-166534)](docs/TESTING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-4338CA)](LICENSE)

<br />

[![Download Android APK (v1.0.1)](https://img.shields.io/badge/Download%20Android%20APK-v1.0.1-4338CA?style=for-the-badge&logo=android&logoColor=white)](https://expo.dev/accounts/tayyabali7200/projects/communityconnect/builds/6101165c-faf5-4964-84ed-0788b2ed8104)

</div>

---

## Download the App (Android)

Want to try **CommunityConnect v1.0.1** right away on your Android phone without setting up a dev environment?

1. Open the **[CommunityConnect v1.0.1 Android Build](https://expo.dev/accounts/tayyabali7200/projects/communityconnect/builds/6101165c-faf5-4964-84ed-0788b2ed8104)** on your phone (or scan its QR code).
2. Tap **Download / Install** to save the `.apk` file.
3. Open the downloaded `.apk`, allow **"Install unknown apps"** for your browser if prompted, and tap **Install**.

> **Note:** This is a preview `.apk` connected directly to the live Supabase backend. *iOS users:* run locally via **Expo Go** using the setup steps below.

---

## Why CommunityConnect?

Local communities often rely on noisy chat groups where urgent issues get buried and residents hesitate to speak up. **CommunityConnect** replaces scattered messages with a structured, accountable workflow:

- **Clear prioritization** — every issue is ranked by atomic community votes.
- **Safe reporting** — members can post anonymously; other members never see who posted, while the single community Admin always can for accountability.
- **Visible progress** — a strict status state machine, official notes, and Before/After photo proof close the loop.
- **Zero custom backend** — powered entirely by Supabase Postgres, Auth, Storage, Realtime, and Row-Level Security (RLS).

---

## Key Features

| Area | Highlights |
| --- | --- |
| **Authentication** | Email + password signup/login, 6-digit email OTP verification, OTP password reset, persisted sessions, and protected route guards |
| **Communities** | Create a community (single Admin), join instantly via `COMM-XXXX` invite code or **QR scanner**, request access via directory search, switch active communities |
| **Reporting & Feed** | 10–500 char descriptions, 5 built-in color-coded categories **plus custom `"Other"` category** (2–30 chars), camera/gallery photo with client-side EXIF-stripping JPEG compression, anonymous toggle, paginated feed with batch-signed photo URLs |
| **Voting & Filters** | Atomic up/downvotes (`+1`, `-1`, switch, remove) with optimistic UI, animated sliding `Top Voted` / `Newest` toggle, and category filter chips (including **Other**) |
| **Admin Dashboard** | Vote-ranked priority queue, real author name & email view (including anonymous posts), urgency tags (`Low`/`Medium`/`High`), strict status workflow, required rejection notes, optional Before/After proof cards, spam deletion with storage cleanup |
| **Members, Invites & Stats** | Approve/reject join requests, remove members, copy/share/QR invite codes, one-tap code regeneration, and a live community health banner with `% Resolved` progress bar |
| **Live Notifications** | Postgres triggers + Supabase Realtime bell badge with pop animation, floating toast banner, and cross-community inbox |
| **Polish & Hardening** | Pulsing animated splash with smooth exit transition, sweeping shimmer skeletons, floating `+` quick-report FAB, join-code lockout (5 fails / 15 min), posting rate limit (10 / hr / community), read-only SQL security audit, `AppErrorBoundary`, offline hints, WCAG AA contrast |

---

## How It Works

### User & Issue Lifecycle

```mermaid
flowchart LR
  Auth["Email + 6-digit OTP"] --> Comm["Create / Join (Code or QR)"]
  Comm --> Report["Report Issue\n(Photo + Category + Anon Toggle)"]
  Report --> Feed["Community Feed\n(Vote & Filter)"]
  Feed --> Queue["Admin Priority Queue\n(Sees Real Author)"]
  Queue --> Proof["Status Update +\nBefore / After Proof"]
  Proof --> Live["Live Realtime\nNotification"]
```

### Enforced Status Workflow

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> UnderReview: Admin review
  Pending --> InProgress: Start work
  Pending --> Resolved: Optional After photo
  Pending --> Rejected: Note required
  UnderReview --> InProgress
  UnderReview --> Resolved
  UnderReview --> Rejected: Note required
  InProgress --> Resolved
  InProgress --> Rejected: Note required
  Resolved --> [*]
  Rejected --> [*]
```

---

## Role Permissions & Security

| Capability | Outsider / Pending | Active Member | Community Admin |
| --- | :---: | :---: | :---: |
| Read community feed, photos & stats | No | Yes | Yes |
| Create posts & cast votes | No | Yes | Yes |
| See author of **anonymous** posts | No | **Never** | Yes (RPC only) |
| View invite code / regenerate QR | No | No | Yes |
| Approve/remove members & view emails | No | No | Yes |
| Update status, urgency, notes & delete spam | No | No | Yes |

### How Anonymity Is Guaranteed

Postgres RLS filters **rows**, not columns. To guarantee members can never leak an anonymous author:

1. `public.posts` contains **no author or user column**.
2. Author identity lives exclusively in `public.post_authors`, readable only by the author or that community's Admin.
3. Member-facing RPCs (`get_feed`, `get_post`, `get_post_updates`, `get_community_updates`) always return `author_name = NULL` for anonymous posts — even to the author and Admin.
4. Only admin-verified RPCs (`get_admin_queue`, `get_admin_post`) return real author name and email.
5. Photos are re-encoded client-side as fresh JPEGs (`exif: false`) via base64 upload to strip EXIF/GPS metadata and live in a **private** `post-photos` bucket accessed via short-lived signed URLs.

---

## Architecture

```mermaid
flowchart LR
  App["Expo App (Android / iOS)"] -->|"Auth & RPCs (anon key)"| SB["Supabase"]
  App -->|Realtime WebSocket| RT["Supabase Realtime"]
  App -->|Signed URLs / JPEG Uploads| ST["Storage: post-photos (private)"]
  SB --> RLS["Postgres + RLS + Triggers"]
  RLS --> DB["profiles · communities · memberships · community_invites · posts · post_authors · votes · post_updates · notifications · join_attempts"]
  RLS --> RT
```

Deep dives: [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`API.md`](docs/API.md) · [`SECURITY.md`](docs/SECURITY.md) · [`VERSIONS.md`](docs/VERSIONS.md)

---

## Tech Stack

- **Mobile:** React Native 0.88, Expo SDK 58, Expo Router, TypeScript (`strict: true`), TanStack Query, Zod
- **Backend:** Supabase (Postgres, Auth, Storage, Realtime, Row-Level Security, `SECURITY DEFINER` RPCs)
- **Tooling:** ESLint (`expo lint`), Prettier, Jest (`jest-expo`), `@testing-library/react-native`, Supabase CLI, EAS Build

---

## Getting Started (Windows / PowerShell)

### Prerequisites
- Node.js LTS (see `.nvmrc`) and npm
- Expo Go installed on your Android or iOS phone
- A free-tier [Supabase](https://supabase.com/) project

### Setup
1. **Clone and install dependencies:**
   ```powershell
   git clone https://github.com/tayyabali7200/CommunityConnect.git
   cd CommunityConnect
   npm.cmd install
   ```
2. **Configure environment variables:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` from **Supabase Dashboard → Project Settings → API**. Never put the `service_role` key in `.env` or app code.
3. **Push database schema and generate types:**
   ```powershell
   npx.cmd supabase login
   npx.cmd supabase link --project-ref <your-project-ref>
   npm.cmd run db:push -- --remote
   npm.cmd run gen:types
   ```
4. **Configure Supabase Auth email templates (required for 6-digit OTPs):**
   - **Authentication → Providers → Email:** enable **Confirm email** and set **Email OTP Length** to `6`.
   - **Authentication → Email Templates:** in both **Confirm signup** and **Reset password**, include `{{ .Token }}` so users receive the 6-digit code instead of a magic link.
5. **Run the app:**
   ```powershell
   npx.cmd expo start --clear
   ```
   Scan the QR code with Expo Go on your phone (add `--tunnel` if your phone cannot reach your PC over LAN).

*(Optional: load sample issues across all categories using [`supabase/demo_seed.sql`](supabase/demo_seed.sql) in the SQL Editor.)*

---

## Project Structure

```text
app/                # Expo Router screens (thin; no business logic)
src/
  components/       # Shared UI primitives, AnimatedSplash, AppErrorBoundary
  features/         # auth, communities, posts, votes, admin, notifications
  lib/              # env, supabase, queryClient, errors, logger
  theme/            # WCAG AA colors, elevation, spacing, typography
  types/            # Generated Supabase Database types
  utils/            # timeAgo, formatDuration
supabase/
  migrations/       # Numbered SQL schema migrations (0001..0009)
  tests/            # RLS test scripts + read-only phase10_audit.sql
  demo_seed.sql     # Manual, re-runnable demo data script (not a migration)
__tests__/          # Jest unit and component test suites (11 suites / 89 tests)
docs/               # ARCHITECTURE, API, SECURITY, TESTING, DEPLOYMENT, DEMO_SCRIPT, QA_CHECKLIST, VERSIONS, PROGRESS
```

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npx.cmd expo start --clear` | Start Metro bundler for Expo Go |
| `npm.cmd run typecheck` | Run TypeScript strict check (`tsc --noEmit`) |
| `npm.cmd run lint` | Run ESLint (`expo lint`) |
| `npm.cmd test` | Run Jest suite (`--watchAll=false`) |
| `npx.cmd expo-doctor` | Check Expo SDK dependency & config health |
| `npx.cmd expo export --platform android` | Verify Android production bundle |
| `npm.cmd run db:push -- --remote` | Push migrations to linked Supabase project |
| `npm.cmd run gen:types` | Regenerate `src/types/database.ts` |

---

## Testing & Deployment

- **Testing & Security Audit:** [`docs/TESTING.md`](docs/TESTING.md) · [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md) · [`supabase/tests/README.md`](supabase/tests/README.md)
- **Android APK Preview Build (EAS):** [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- **Demo Walkthrough:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)

## License

MIT — see [`LICENSE`](LICENSE).
