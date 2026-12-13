# AGENTS.md: CommunityConnect

## 1. Project purpose
CommunityConnect is a cross-platform mobile app (Android and iOS) for local communities
(apartments, neighborhoods, colleges, civic groups). Members report local problems with
text, an optional photo and a category, vote to prioritize them, and track the actions
the community Admin takes. Members may post anonymously, but the Admin can always see
the real author.

## 2. Users
- **Admin**: creates a community and is its single Admin. Reviews issues ranked by votes,
  sees real author identity (including on anonymous posts), updates status, posts official
  responses and resolution photos, manages members, shares the invite code, deletes spam.
- **Member**: joins one or more communities (invite code or directory), posts public or
  anonymous reports, votes, views the community feed and the Admin Actions feed.
- A person can be Admin in one community and Member in another.

## 3. Scope
In scope: splash animation; signup/login with email + password; email OTP verification;
forgot/reset password; create/join/switch communities; posts with photo and category;
anonymous toggle; up/downvotes; feed sorting (Top Voted / Newest); status workflow;
Admin responses and Before/After proof cards; category chips; admin-set urgency tags;
community health stats banner; invite code (COMM-XXXX) with QR; in-app notifications;
member management.

### Explicit non-goals (do NOT build)
- Chat/DMs, comments threads, or social following
- Multiple admins, co-admins, or admin transfer
- Web app, admin web panel, or any custom backend server (Supabase only)
- Payments, ads, analytics SDKs, or social login
- Remote push notifications (stretch phase only, and only if asked)
- Any paid service

## 4. Tech stack
- React Native + Expo, TypeScript (strict), Expo Router, TanStack Query
- Supabase: Postgres, Auth, Storage, Realtime, Row-Level Security
- Exact versions: see `docs/VERSIONS.md` (generated in Phase 0 and pinned). Do NOT upgrade
  any package or the Expo SDK unless explicitly told to.
- Tooling: Node LTS, npm, ESLint (`expo lint`), Jest with `jest-expo` and
  `@testing-library/react-native`, Prettier
- OS of the developer: Windows 11, PowerShell. Give all shell commands in PowerShell syntax.

## 5. Folder structure
```
communityconnect/
├─ AGENTS.md
├─ README.md
├─ LICENSE
├─ .env.example
├─ .gitignore
├─ app.json
├─ package.json
├─ tsconfig.json
├─ app/                          # Expo Router screens ONLY (thin, no business logic)
│  ├─ _layout.tsx                # providers, splash gate, auth redirect
│  ├─ index.tsx                  # entry redirect
│  ├─ (auth)/
│  │  ├─ login.tsx
│  │  ├─ register.tsx
│  │  ├─ verify-otp.tsx
│  │  ├─ forgot-password.tsx
│  │  └─ reset-password.tsx
│  ├─ (app)/
│  │  ├─ (tabs)/
│  │  │  ├─ _layout.tsx          # bottom tabs
│  │  │  ├─ feed.tsx
│  │  │  ├─ create.tsx
│  │  │  ├─ admin-actions.tsx    # member: updates feed / admin: dashboard
│  │  │  └─ profile.tsx
│  │  ├─ post/[id].tsx
│  │  ├─ communities/{create,join,switch}.tsx
│  │  └─ admin/{members,invite}.tsx
├─ src/
│  ├─ features/                  # one folder per domain
│  │  ├─ auth/                   # api.ts, hooks.ts, components/, schemas.ts
│  │  ├─ communities/
│  │  ├─ posts/
│  │  ├─ votes/
│  │  ├─ admin/
│  │  └─ notifications/
│  ├─ components/ui/             # Button, Card, Chip, Badge, Avatar, EmptyState, Skeleton
│  ├─ lib/                       # supabase.ts, queryClient.ts, env.ts, logger.ts
│  ├─ theme/                     # colors.ts, spacing.ts, typography.ts
│  ├─ types/                     # database.ts (generated), domain.ts
│  └─ utils/
├─ supabase/
│  ├─ migrations/                # numbered .sql files, the source of truth for the schema
│  └─ seed.sql
├─ assets/                       # icon, splash, logo
├─ docs/                         # VERSIONS.md, PROGRESS.md, ARCHITECTURE.md
├─ __tests__/
└─ .github/{workflows/ci.yml, PULL_REQUEST_TEMPLATE.md, ISSUE_TEMPLATE/}
```

## 6. Coding standards
- **Naming**: files `kebab-case.ts(x)` except components `PascalCase.tsx`; hooks `useXxx`;
  DB tables/columns `snake_case`; TS types `PascalCase`; constants `UPPER_SNAKE_CASE`.
- **Typing**: `strict: true`. No `any` (use `unknown` and narrow). Database types come from
  Supabase generated types in `src/types/database.ts`. Validate form input with zod.
- **Layering**: screens in `app/` call hooks from `src/features/*/hooks.ts`; hooks call
  `src/features/*/api.ts`; only `api.ts` files talk to Supabase.
- **Error handling**: every API function throws a typed `AppError` (message safe for users).
  Every screen handles loading, empty and error states. Never swallow errors silently.
- **Logging**: use `src/lib/logger.ts`. No `console.log` in committed code. Never log
  emails, tokens, passwords or anonymous authors' identities.
- **Comments**: explain *why*, not *what*. Keep functions small (< 50 lines).
- **UI**: use theme tokens only (no hard-coded colors). Status colors: Pending = amber,
  Under Review = indigo, In Progress = blue, Resolved = green, Rejected = red.
  Touch targets >= 44px. Support light mode first.

## 7. Architecture rules
1. **Per-community isolation is enforced in the database (RLS), never only in the UI.**
   Every community-scoped table has `community_id` and an RLS policy.
2. **Anonymity rule**: members must NEVER be able to read the author of an anonymous post.
   Author identity lives in a separate table (`post_authors`), readable only by the author
   and that community's Admin. Feeds are read through the approved view/RPC, never by
   selecting author columns directly. Test this in every phase that touches posts.
3. Only the anon key is used in the app. The service-role key never appears in app code,
   `.env.example`, or the repo.
4. Schema changes happen ONLY through new numbered files in `supabase/migrations/`.
   Never edit an applied migration.
5. Photos go to Supabase Storage with per-community path prefixes and storage policies.
   Compress images client-side before upload.
6. Keep it simple: no state libraries beyond TanStack Query and one React Context for the
   active community. No extra abstraction layers.

## 8. NEVER do
- Never add a new dependency without asking me first and explaining why.
- Never put secrets, keys or real emails in code, commits, logs or docs.
- Never edit files outside the current phase's scope.
- Never delete or rename files without my explicit confirmation.
- Never disable RLS, loosen a policy, or use the service-role key to "make it work".
- Never upgrade Expo, React Native or any package version on your own.
- Never use `git push --force`, `git reset --hard`, or commit directly to `main`.
- Never mark a task done without running the checks in section 11.
- Never invent requirements. If something is unclear, stop and ask.

## 9. Environment variables (names only; values live in `.env`, which is git-ignored)
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- (CLI only, local shell, never in the app) `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`
Keep `.env.example` in sync with these names whenever a variable is added.

## 10. Commands (PowerShell, from repo root)
- Install: `npm install`
- Run (phone via Expo Go): `npx expo start` (add `--tunnel` if the phone cannot reach the PC)
- Type check: `npx tsc --noEmit`
- Lint: `npx expo lint`
- Test: `npm test -- --watchAll=false`
- Check Expo compatibility: `npx expo-doctor`
- Build check: `npx expo export --platform android`
- Database: `npx supabase link --project-ref <ref>`, then `npx supabase db push`
- Regenerate DB types: `npx supabase gen types typescript --linked > src/types/database.ts`

## 11. Definition of Done (for every task)
- [ ] Code compiles: `npx tsc --noEmit` clean
- [ ] `npx expo lint` clean; `npm test -- --watchAll=false` green
- [ ] App boots in Expo Go with no red screen, and the new feature works on the phone
- [ ] Loading, empty and error states handled
- [ ] RLS verified for any new or changed table (member vs admin vs outsider)
- [ ] No secrets in the diff; `.env.example` updated if needed
- [ ] Only files in the phase scope were changed
- [ ] You gave me: summary of changes, files touched, how to verify, known limitations

## 12. Working agreement
- Work on one phase at a time. Read the phase prompt fully, then outline your plan in
  5 to 10 lines and wait for my "go" only if the prompt asks you to.
- When a requirement is ambiguous or two instructions conflict, STOP and ask a
  specific question. Do not guess.
- End every task with: (1) what you changed, (2) how I verify it, (3) what is
  left or risky.