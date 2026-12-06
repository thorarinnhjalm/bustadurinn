# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Bústaðurinn.is is a free platform for managing shared Icelandic summer houses (sumarhús). All user-facing text is in Icelandic. Private, proprietary product owned by Neðri Hóll Hugmyndahús ehf.

**The platform is fully free** — there are no subscriptions, trials, or payment gates. All houses have `subscription_status: 'free'`. Do not introduce subscription/payment logic.

## Commands

```bash
npm run dev          # Vite dev server on port 5173
npm run build        # Production build via SWC → dist/ (drops console.* and debugger)
npm run preview      # Preview production build locally
npm run lint         # ESLint (flat config format)
npm run typecheck    # tsc for tsconfig.app.json, tsconfig.node.json and tsconfig.api.json (api/, non-strict)
npm run verify       # lint + typecheck + test (what CI runs before building)
npm run test         # Vitest (single run)
npm run test:ui      # Vitest with browser UI
npm run test:watch   # Vitest in watch mode
npm run test:coverage # Vitest with V8 coverage
npx vitest run src/utils/rbac.test.ts  # Run a single test file
npx tsc -p tsconfig.app.json --noEmit  # Type check (plain `npx tsc --noEmit` is a silent NO-OP — root tsconfig has files:[] with project references)
npm run test:e2e     # Playwright E2E tests (requires dev server running)
npm run test:e2e:ui  # Playwright with interactive UI
```

CI: `.github/workflows/ci.yml` runs on pull requests and pushes to `main` (Node 24): `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (with Chrome for the postbuild prerender via `PRERENDER_CHROMIUM_PATH`), then `node scripts/verify-dist.js`. It does not deploy anything; Vercel deploys from `main` and `firestore.rules`/`storage.rules` are published by hand. Run `npm run verify` before pushing. `api/` is checked by `tsconfig.api.json` (nodenext, `strict: false`, tests excluded).

Utility scripts in `scripts/`:
```bash
npm run seed-email-templates  # Seed email templates to Firestore
npm run generate-sitemap      # Generate sitemap.xml
npm run migrate-admin-rbac    # Migrate admin to RBAC system
```

Past one-off debugging/migration scripts (they run against production Firebase) live in `scripts/one-off/` and are not maintained. Historical session notes and status reports live in `docs/archive/` and are not a source of truth; current docs are this file and `docs/engineering/`.

## Architecture

**React 19 SPA** with TypeScript 5.9, Vite 7, deployed on Vercel Pro. Backend is Firebase (Firestore, Auth, Storage). Serverless API routes live in `/api/` (Vercel Functions). Node.js 24.x required.

### Key Layers

- **Pages** (`src/pages/`): Route-level components. Only `LandingPage` is eagerly loaded; every other page (including Login, Signup, Onboarding, Dashboard) is lazy-loaded via `React.lazy`, because those import the Firebase SDK and must stay off the first load of public pages. `App.tsx` starts the chunk of the page being opened before React renders (`ROUTE_CHUNKS`).
- **Components** (`src/components/`): Reusable UI, organized by feature subdirectories (`finance/`, `tasks/`, `calendar/`, etc.).
- **Services** (`src/services/`): Thin async functions wrapping direct Firestore SDK calls. No classes, no ORM. All services convert Firestore `Timestamp` → JS `Date` on reads.
- **Store** (`src/store/appStore.ts`): Single Zustand store for global state (currentUser, currentHouse, auth state). No selectors or computed values — derivation happens in hooks. `logout()` resets store state but does NOT call Firebase `signOut()` — the calling component must do that. Does not persist to localStorage.
- **Hooks** (`src/hooks/`): `useEffectiveUser` is the canonical hook for current user (handles impersonation). `useUserRole` and `usePermissions` for RBAC. Subdirs: `admin/`, `settings/`.
- **API routes** (`api/`): Vercel serverless functions for operations requiring secrets (email via Resend, Firebase Admin SDK, rate limiting via Upstash Redis). Shared helpers in `api/utils/` (firebaseAdmin, ratelimit, apiAuth).
- **Types** (`src/types/models.ts`): All Firestore data model interfaces. RBAC types in `src/types/rbac.ts`.

### Dev Server

Vite uses SWC (not Babel) via `@vitejs/plugin-react-swc`. In dev mode, `/api` requests are proxied to `https://bustadurinn.is` — no local API server needed.

### Build Notes

- `build.target: 'es2020'` — no legacy browser polyfills
- **All `console.*` calls are stripped in production builds** (`esbuild.drop: ['console', 'debugger']`). Use `logger` from `src/utils/logger.ts` instead — `logger.debug` is dev-only; `logger.warn`/`error` fire everywhere.
- Sourcemaps are generated with `sourcemapExcludeSources: true` — maps exist but source content is not embedded.
- Manual chunks: `react-vendor` (react, react-dom, react-router-dom), `firebase` (firebase/\*), `ui-vendor` (lucide-react, date-fns).

### Routing

React Router DOM v7 with `BrowserRouter` in `src/App.tsx`. Public pages use Icelandic URL slugs (`/eiginleikar`, `/spurt-og-svarad`, `/torgid`). Route guards: `ProtectedRoute` (auth check) and `AdminRoute` (RBAC super_admin check). Catch-all `*` redirects to `/` (no 404 page). Notable routes: `/prufa` → `SandboxPage` (demo mode), `/admin/migrate` → `MigrationPage`.

**Provider order in App.tsx (outermost first):** `ErrorBoundary` → `ImpersonationProvider` → `HelmetProvider` → `Router` → `ImpersonationBanner` → `Suspense` → `Routes`. `FeedbackWidget` is mounted outside `<Routes>` and is visible on every page.

`AuthHandler` is a renderless component (returns `null`) loaded lazily by `AuthBootstrap` (`src/components/AuthBootstrap.tsx`, rendered inside `<Router>`; helpers in `src/utils/authBootstrap.ts`), because it is what pulls in the Firebase SDK. App routes (login, signup, onboarding, dashboard, ...) start it immediately; public marketing routes (`isDeferredAuthPath`) start it when the page is usable (load + idle, or first interaction, via `window.__whenPageUsable` from `index.html`), at once when `hasPersistedFirebaseAuth()` finds a persisted sign-in, and as soon as the user navigates to an app route. The store's `isLoading` stays `true` until it reports, so `ProtectedRoute` shows its spinner meanwhile. `AdminRoute` is its own lazy file. `funnel.ts`, `pushNotifications.ts` and `ImpersonationContext` import Firebase dynamically; do not add static `@/lib/firebase` / `firebase/*` imports to modules used by marketing pages (`NewsletterSignup`, `LandingPage`, `ForProvidersPage` load Firestore on submit/idle). `scripts/prerender.js` sets `window.__PRERENDER__`, which skips all deferred starts. It handles the Firebase `onAuthStateChanged` subscription, populates the Zustand store, and auto-repairs "orphan" users (Firebase Auth account exists but no Firestore profile). It waits 15 seconds post-signup before self-repairing to avoid racing with `SignupPage`.

### Authentication & RBAC

Firebase Auth (email/password, Google OAuth, Facebook OAuth). Auth listener in renderless `AuthHandler` component. System roles: `super_admin | support_admin | regular_user`. House roles: `owner | admin | member | viewer` (hierarchical). Roles stored in Firestore `user_roles/{userId}`.

**`useUserRole`** makes a one-shot `getDoc` (not `onSnapshot`) — roles do not update live while the page is open. Resets to `'regular_user'` on any error.

**`usePermissions`** takes `(userId, houseId?, hideFinances?)`. `hideFinances` maps to `House.privacy_hide_finances` — members lose `canViewFinances` when set. Result is `useMemo`-cached.

### Impersonation (God Mode)

Super admin can impersonate users. State managed via `ImpersonationContext` (`src/contexts/ImpersonationContext.tsx`), persisted to `localStorage`. Always use `useEffectiveUser()` to get the current user — it transparently returns the impersonated user when active. `isAdmin` is always `false` while impersonating (by design).

### Sandbox / Demo Mode

`src/pages/SandboxPage.tsx` (`/prufa`) is a self-contained demo with its own inline mock data; it does not use `SandboxContext`. `SandboxContext` (`src/contexts/SandboxContext.tsx`), `src/utils/sandboxMockData.ts` and `sandboxStorage.ts` are currently not imported by any page or component, and no `SandboxProvider` is mounted anywhere.

### Organizations

B2B feature for companies/unions, with its own Firestore subcollection hierarchy under `organizations/{orgId}/` (members, access_requests, booking_requests, admin_actions). Dedicated service: `organizationService.ts`.

### External Integrations

- **Payday.is** — Icelandic invoicing service. `/api/payday-create-invoice.ts` is admin-only and uses OAuth2 client credentials. Env: `VITE_PAYDAY_CLIENT_ID`, `PAYDAY_SECRET_KEY`, `PAYDAY_TOKEN_URL`.
- **FCM Push Notifications** — Firebase Cloud Messaging via `/api/push-notification.ts`. Client-side token registration in `src/utils/pushNotifications.ts`.
- **Open-Meteo** — Weather data, no auth required. Service: `src/services/weatherService.ts`.
- **Road conditions** — Via Vegagerðin API, no auth. Proxied through `/api/road-conditions.ts` (10-min cache).

### Error Tracking

Sentry is configured for error tracking and performance monitoring (`@sentry/react`). DSN via `VITE_SENTRY_DSN` env var. UTM parameters are captured once on app mount and sent to Sentry.

## API Routes

Routes are grouped by what the code requires today (check the file's own auth call before relying on this list):

- **No auth:** `contact.ts` (rate-limited via Upstash), `road-conditions.ts`, `weather.ts`, `invite-info.ts`, `guestbook-entry.ts` (the guest-link token is the credential), `account/data-deletion-callback.ts` (verifies Facebook's `signed_request` signature), `csp-report.ts` (CSP violation sink, rate-limited via Upstash, always 204)
- **Any signed-in user** (Firebase ID token): `send-email.ts` (own address only unless super admin), `invite-member.ts` (20/h and 50/day per user; finds existing accounts by their Firebase Auth email and adds only verified ones directly, everyone else gets an invitation link; house and sender names come from Firestore, not the request, but are still user-chosen), `join-house.ts`, `booking-notification.ts`, `push-notification.ts`, `house-members.ts`, `house-notification.ts`, `leave-house.ts`, `remove-member.ts` and `transfer-manager.ts` (house-manager checks inside), `delete-account.ts` (needs a sign-in less than 10 minutes old)
- **Admin only:** `search-console.ts`, `payday-create-invoice.ts`, `admin-delete-house.ts`, `admin-send-reply.ts`, `admin-audit-users.ts`, `admin-delete-user.ts`, `admin-repair-user.ts`, `analytics.ts` (GA4)
- **Cron (Bearer `CRON_SECRET`):** `cron/recover-orphans.ts`, `cron/weather-alerts.ts`. Cron routes fail closed: they return 500 and do nothing when `CRON_SECRET` is unset.

**Daily email cap:** `reserveDailyUserEmails()` in `api/utils/ratelimit.ts` is one site-wide Upstash counter (`DAILY_USER_EMAIL_CAP`, 500/day) for mail ordinary users can send to other people: `invite-member`, `send-email` (non-admins) and `booking-notification`. Admin, cron and contact-form mail (it only goes to the site owner) is not counted. Past the cap the email is skipped and an error logged.

**Never trust `users/{uid}.email` for identity:** `firestore.rules` only lets a user store their own sign-in email there, but older profiles may hold anything. Look accounts up with `admin.auth().getUserByEmail()`.

`api/utils/ratelimit.ts` `checkRateLimit` fails closed by default (503 if the Upstash backend errors). Authenticated routes pass `{ failOpen: true }` so a Redis outage does not take the feature down.

### Two Admin Auth Middleware Systems

There are two auth helpers in `api/utils/` with **different contracts** — do not mix them:

1. **`apiAuth.ts`** — `requireAuth(req)` (any user) and `requireAdmin(req)` (RBAC super_admin check via Firestore). Throws on failure. **Use this for new routes.**

2. **`admin-auth.ts`** — `verifyAdminToken(req, res)`. Has hardcoded fallback admin emails/UID before doing an RBAC check. Returns `null` and writes the HTTP response itself on failure (different API contract). Only used by the older admin routes.

### Firebase Admin in API Routes

`api/utils/firebaseAdmin.ts` exports factory functions `getDb()` and `getAuth()` plus the `admin` namespace (`import { admin }` works, e.g. for `admin.firestore.FieldValue`). It does **not** export `db` or `auth` — `import { db }` resolves to `undefined`. When writing or editing API routes, always use:

```ts
import { initializeFirebaseAdmin, getDb, getAuth } from '../utils/firebaseAdmin';
const db = getDb();
const auth = getAuth();
```

### Email System

Two parallel delivery paths exist:

1. **Template-based** (`api/send-email.ts`): Fetches HTML from `email_templates/{templateId}` Firestore collection. Falls back to 4 hardcoded system templates (`general_notification`, `welcome`, `onboarding_complete`, `finish_setup`) if not found. Variables use `{key}` syntax; values are HTML-stripped before insertion.

2. **Inline HTML** (`invite-member.ts`, `booking-notification.ts`, cron jobs): Generates email HTML directly in the function — bypasses the template system entirely. Cron jobs call Resend directly, not through `/api/send-email`.

From address is always `Bústaðurinn <hallo@bustadurinn.is>`. Run `npm run seed-email-templates` to populate Firestore with `welcome`, `invite`, and `trial_ending` templates from `scripts/email-templates/`.

## Code Conventions

- **Import alias**: `@/*` maps to `src/*` — always use this, never relative `../../` paths
- **Type imports**: Must use `import type { ... }` syntax (`verbatimModuleSyntax: true`)
- **No enums/namespaces**: `erasableSyntaxOnly: true` — use union types instead
- **Strict TypeScript**: `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`
- **`any` is allowed**: `@typescript-eslint/no-explicit-any` is disabled
- **File naming**: PascalCase for components/pages, camelCase for hooks/utils/services
- **Unused args**: Prefix with `_` to satisfy linter
- **Firestore timestamps**: Use `serverTimestamp()` for writes, convert Firestore Timestamps to JS `Date` on reads
- **Language**: All user-facing strings in Icelandic, Icelandic date locale (`is-IS`), ISK currency
- **Firebase client**: `experimentalForceLongPolling: true` and `ignoreUndefinedProperties: true` are set in `src/lib/firebase.ts` (Safari compatibility)
- **Funnel tracking**: Record new-user funnel steps and errors with `trackFunnel()` from `src/utils/funnel.ts`. It writes to `funnel_events`, never throws, and buffers events from before sign-in. Call it as `void trackFunnel(...)`. See `docs/engineering/SYSTEM_MODEL.md` for the event list and how to read reload vs remount vs back.
- **Logging**: Use `logger` from `src/utils/logger.ts` — never `console.log` directly. `logger.debug` is dev-only; `logger.warn`/`error` fire everywhere. The production build drops all `console.*` calls anyway.
- **`userService.ts` fan-outs**: Name updates sync across 7+ collections using `writeBatch`. `in` queries are chunked into groups of 10 (Firestore limit).

## Styling

Tailwind CSS 3.4 with a custom "Scandi-Minimalist" design system defined in `src/index.css`. Key design tokens:

- Colors: `bone` (#fdfcf8), `charcoal` (#1a1a1a), `amber` (#e8b058), warm greys
- Fonts: `font-serif` = Fraunces (headings), `font-sans` = Inter (body), self-hosted variable fonts via `@fontsource-variable` (`src/styles/fonts.css`, woff2 preloads injected by a Vite plugin; no Google Fonts request; `Inter Fallback` is a metric-matched Arial face listed after Inter)
- Page chrome: use `PageHeader`/`PageContainer` (`src/components/PageHeader.tsx`) for app pages; border radius is capped at 6px in `tailwind.config.js`
- Sharp corners (max 6px radius), high whitespace, 200ms transitions
- Pre-built classes: `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.card`, `.input`, `.badge`, `.toast`

## Testing

Vitest + @testing-library/react with jsdom. Globals enabled (`describe`, `it`, `expect` don't need imports). Firebase is globally mocked in `src/test/setup.ts`. Test files are collocated next to source (e.g., `utils/rbac.test.ts`). Config is in `vite.config.ts` (no separate vitest config).

Security rules (`firestore.rules`, `storage.rules`) have their own suite in `tests/rules/` (files are `*.rules.ts`, so `npm test` does not run them): `npm run test:rules` starts the Firestore and Storage emulators via `firebase emulators:exec` and runs `vitest.rules.config.ts`. It needs Java (JDK 11+) and downloads the emulator JARs to `~/.cache/firebase/emulators` on first run. The project id is `demo-bustadurinn`, so it can never reach the real Firebase project. When you change a rule, add allow and deny cases there, and copy the exact `where`/`orderBy` shape of the client query for list rules.

E2E tests use Playwright (Chromium only). Tests live in `tests/e2e/`. The dev server must be running on `http://127.0.0.1:5173` before running E2E tests.

**Emulator e2e suite** (`tests/e2e-emulator/`, config `playwright.emulator.config.ts`): drives the real app in Chromium against the Firebase emulators (Auth/Firestore/Storage, loading the real `firestore.rules`/`storage.rules`) as a normal, non-admin user (`m-superadmin.spec.ts` signs in as a seeded `super_admin` and the admin `/api` routes are mocked with a super-admin check on `user_roles`; `n-organization.spec.ts` covers `/organizations/:orgId/admin`; `o-split-risks.spec.ts` covers state moved between components), at 1280x800 (`desktop` project) and 390x844 (`mobile` project, specs tagged `@mobile`). Nothing talks to the real Firebase project or the production API: every `/api/*` call is answered by a mock in `tests/e2e-emulator/support/fixtures.ts` (an un-mocked `/api` call, a request to a real host, an uncaught page error, a `console.error` or a Firestore `permission-denied` fails the test), third parties are blocked, and data is seeded through the emulators' REST endpoints (`support/seed.ts`; `seedSuperAdmin()` and `seedOrganization()` add the admin and organization data). Native `prompt()` answers are queued with the `promptAnswers` fixture, and a test may tolerate a named uncaught page error only through `allowedPageErrors` (with a comment saying why). The client only connects to the emulators when built with `VITE_USE_EMULATORS=true` (`src/config/firebase.ts`, `src/lib/firebase.ts`); production builds without the flag contain no emulator hosts. Three terminals:
```bash
# 1. emulators (the sandbox proxy vars break emulator-to-emulator calls, so unset them)
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy -u GLOBAL_AGENT_HTTP_PROXY -u GLOBAL_AGENT_HTTPS_PROXY \
  npx firebase emulators:start --only auth,firestore,storage --project demo-bustadurinn
# 2. dev server on the emulators (port 5197; /api is mocked by the tests, never reaches production)
VITE_USE_EMULATORS=true npx vite --port 5197 --host 127.0.0.1
# 3. the suite (screenshots land in the git-ignored tests/e2e-emulator/screenshots/)
npm run test:e2e:emulator            # add `-- -g finance` or `--project=mobile` to narrow
```
Set `PW_CHROMIUM_PATH` if the Chromium pinned by `@playwright/test` is not installed (the config falls back to `/opt/pw-browsers/chromium`). The API handlers that change data (join-house, leave-house, remove-member, transfer-manager, guestbook-entry) are simulated against the emulator by the mock, not run for real.


## Deployment

Vercel Pro, auto-deploys from `main` branch. SPA fallback configured — all non-`/api` routes rewrite to `index.html`. Security headers (HSTS, CSP, X-Frame-Options) set in `vercel.json`.

**CSP:** the enforcing `Content-Security-Policy` is loose (`'unsafe-inline'`/`'unsafe-eval'` in `script-src`). A strict `Content-Security-Policy-Report-Only` runs next to it; reports go to `/api/csp-report` and appear in Vercel logs as `csp-violation`. Inline-script hashes in that policy are checked by `scripts/verify-dist.js` (edit an inline script in `index.html` and CI tells you the new hash). Details and the tightening procedure: `docs/engineering/CSP.md`.

Cron jobs (configured in `vercel.json`):
- `/api/cron/weather-alerts` — daily at 07:00 (scans upcoming bookings and sends an in-app + push warning to the booking's user when severe weather is forecast for the stay; sets `weather_alert_sent` on the booking)
- `/api/cron/recover-orphans` — daily at 12:00 (repairs houses with missing owner records)

## Environment Variables

Client-side vars (prefixed `VITE_`) are documented in `.env.example`. Server-side vars used by API routes (set in Vercel dashboard):

| Var | Used by |
|-----|---------|
| `FIREBASE_SERVICE_ACCOUNT` | Firebase Admin SDK — full JSON string (preferred over the three vars below) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase Admin SDK (alternative) |
| `RESEND_API_KEY` | All email routes |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting; if absent, rate-limited routes return 503 |
| `PAYDAY_SECRET_KEY`, `PAYDAY_TOKEN_URL` | Payday.is invoicing OAuth2 |
| `CRON_SECRET` | Cron job Bearer token auth (required; cron routes refuse to run without it) |
| `FACEBOOK_APP_SECRET` | Facebook OAuth data-deletion callback |

## Firestore Collections

**Core:** `users/{uid}`, `user_roles/{uid}`, `houses/{houseId}`, `invitations` (pending member invites with `token` + `status: 'pending'`), `notifications`, `fcm_tokens`

**House features** (subcollections of `houses/{houseId}`, not top-level): `bookings`, `tasks`, `shopping_list`, `finance_entries`, `budget_plans`, `inventory`, `internal_logs`. The guestbook is the top-level `guestbook` collection; guest links use `guest_views/{token}`.

**B2B:** `organizations/{orgId}/` with subcollections: `members`, `access_requests`, `booking_requests`, `admin_actions`

**Platform:** `contact_submissions` (written only by `api/contact.ts` with the Admin SDK; no client writes), `email_templates`, `coupons`, `feedback`, `funnel_events`

Security rules in `firestore.rules`, storage rules in `storage.rules`. `admin_actions` is immutable — updates and deletes are blocked at the rules level. Composite indexes defined in `firestore.indexes.json`. **`firestore.rules` and `storage.rules` are NOT deployed by Vercel** — publish them manually (Firebase console, or `firebase deploy --only firestore:rules,storage`), together with the code that depends on them.

Firebase emulators available: Auth (:9099), Firestore (:8080), Storage (:9199), UI (:4000).
