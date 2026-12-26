# DisasterReady 2.0

**AI-Powered Emergency Intelligence & Preparedness Platform**

> **Be Prepared. Stay Informed. Stay Safe.**

DisasterReady helps individuals and communities prepare for natural disasters with an
interactive preparedness planner, an emergency kit builder, a safety education centre,
an emergency resource map, an AI preparedness assistant and an alert centre — all in a
premium light/dark themed, installable PWA.

---

## Features

| Area | What it does |
| --- | --- |
| **Landing page** | Hero, features, disaster categories, how-it-works, benefits, featured guides, labelled demonstration statistics, CTA, footer |
| **Dashboard** | Personalised greeting, preparedness score, Recharts analytics (trend, radar, category bars), quick actions, recent alerts/activity, recommended tasks |
| **Preparedness Planner** | Full CRUD checklists across 6 categories with priorities, search, sorting, filters and completion tracking |
| **Emergency Kit Builder** | 72-hour kit management across 6 categories with readiness tracking and per-category progress |
| **Safety Education Centre** | Floods, earthquakes, wildfires, storms/cyclones + general guides with overview, causes, preparation, safety, recovery, misconceptions and official sources; search, filters, bookmarks, reading progress, related guides |
| **Resource Map** | Leaflet map with category filters, search and popups — demonstration locations only, clearly labelled |
| **AI Assistant** | Gemini-powered chat via a secure server-side API route with strict safety guardrails |
| **Alert Centre** | Severity-based demonstration alerts with read/unread states, filters and history |
| **Profile & Settings** | Personal info, saved guides, preparedness history, PDF report export, theme/language/notification preferences |
| **Themes** | Light / Dark / System with persistence and no-flash initialisation (navy dark surfaces) |
| **PWA** | Web app manifest, icons, service worker for offline access to saved guides, install prompt |
| **i18n** | English (complete) + Hindi (core UI) via a dictionary architecture ready for more languages |
| **Accessibility** | Keyboard navigation, labelled forms, ARIA states, reduced-motion support, responsive layouts |

---

## Tech stack

- **Next.js 14** (App Router) + **TypeScript**
- **Tailwind CSS 3** with CSS-variable design tokens
- **Lucide React** icons
- **Supabase** (PostgreSQL + Auth) via `@supabase/supabase-js`
- **Recharts** analytics · **Leaflet / react-leaflet** maps
- **Gemini API** (server-side only) · **jsPDF** report export
- **Vercel** deployment · **GitHub** source control

---

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in your keys (see below)
npm run dev                  # http://localhost:3000
```

The app runs immediately in **demo mode** without any keys: data is stored in
`localStorage` and the UI is clearly labelled as demo. Nothing is ever claimed to be
saved remotely when it is not.

---

## Environment variables

| Variable | Required for | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase auth + data sync | Supabase Dashboard → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase auth + data sync (publishable/anon key — safe for the browser) | Same as above |
| `GEMINI_API_KEY` | AI assistant (server-side only) | https://aistudio.google.com/app/apikey |
| `GEMINI_MODEL` | Optional model override (default `gemini-3.8-flash`) | List models your key can access via the status check |
| `NEXT_PUBLIC_SITE_URL` | Optional public URL for metadata | — |

> ⚠️ **Never** commit `.env.local`, API keys, or the Supabase **service-role** key.
> The service-role key is never used by this app.
>
> **`NEXT_PUBLIC_*` values are inlined at build time.** Set them before `npm run build`
> (or in Vercel → Settings → Environment Variables before deploying) and rebuild after any
> change — otherwise the browser bundle stays in demo mode even though the server sees them.

### Checking the configuration (real checks, not guesses)

`GET /api/status` performs live authenticated calls and returns one of three states per
integration — `connected`, `not_configured` or `failed`:

- **Supabase** — calls `GET {url}/auth/v1/health` with the anon key, then reads
  `public.profiles` through PostgREST. This also proves whether the SQL migration has been
  applied (a missing table is reported as *connection failed — schema missing*).
- **Gemini** — calls `models.list` with the server-side key and verifies that `GEMINI_MODEL`
  is actually offered to that key.

The same statuses appear in **Profile** and **Settings → Integration status** with a
*Re-check* button. Secrets are never returned to the browser.

---

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (the project owner connects
   their own project — no organisation permissions are required).
2. Open **SQL Editor → New query**, paste the contents of
   [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   and run it. This creates all tables, indexes, triggers and Row Level Security policies.
3. Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` into `.env.local`.
4. In **Authentication → URL Configuration**, set **Site URL** to the address you actually use
   and add it (plus `http://localhost:3000`) to **Redirect URLs**. The app builds the links it
   emails from the current browser origin — `${origin}/login?confirmed=1` for sign-up
   confirmation and `${origin}/forgot-password?recovery=1` for password recovery — but Supabase
   only honours a `redirect_to` that is on this allowlist. Leaving it at the default is why
   confirmation emails sometimes open `localhost` on a phone.
5. Rebuild and restart (`npm run build && npm start`, or `npm run dev`). The app detects the
   credentials at build time and switches from demo mode to connected mode automatically.
6. Optionally run [`supabase-grants.sql`](supabase/migrations) (kept beside the migration) if
   `/api/status` reports `42501 permission denied` — newer projects do not always expose new
   tables to the API roles. Column privileges should be `SELECT/INSERT/UPDATE/DELETE` only;
   `TRUNCATE`, `REFERENCES`, `TRIGGER` and `MAINTAIN` are not needed by the app and should be
   revoked for `anon`/`authenticated`.
7. Open **Settings → Integration status**, `/status` or `GET /api/status` and confirm Supabase shows
   **Connected**. Until that check passes, the app keeps working in clearly-labelled demo mode.

> Where to enter the values: locally in `.env.local` at the repository root; on Vercel in
> **Project → Settings → Environment Variables**; in an Arena workspace, ask the agent to write
> them into `.env.local` (never committed) or paste them into the Vercel project settings.

### Database tables

| Table | Purpose |
| --- | --- |
| `profiles` | Display name, location, household size (1 row per user) |
| `preparedness_tasks` | Planner checklist items (user-owned) |
| `emergency_kit_items` | Kit supplies (user-owned) |
| `user_preferences` | Theme, language, notification preferences |
| `saved_guides` | Bookmarked guides (user-owned) |
| `user_activity` | Activity log entries (user-owned) |
| `demo_alerts` | Read-only demonstration alert feed (no user data) |

All private tables enforce **Row Level Security**: users can only access their own rows.
Public educational content lives in code (`lib/data.ts`), separate from private records.

---

## Data synchronisation

- Every change to tasks, kit items, bookmarks, profile and preferences is written to
  localStorage **and** upserted to Supabase when a user is signed in. Writes use
  `onConflict` targets and remove rows deleted locally, so the account mirrors the app.
- Sync failures are never silent: the error message is surfaced in **Settings → Account sync**
  and **Settings → Integration status** instead of claiming a successful remote save.
- **Restore from my account** (Settings) pulls the signed-in user's rows back into the app —
  useful on a new device. RLS guarantees the queries can only return that user's own rows.

---

## Quality assurance scripts

Playwright-driven checks (dev dependency) run against a production build:

```bash
npm run build && npx next start -p 3200   # in one terminal
node qa/sweep.mjs http://127.0.0.1:3200   # routes, drawer nav, theme, CRUD, forms, PDF
node qa/pwa-offline.mjs                   # manifest, service worker, offline guide, 404
node qa/hydration-repro.mjs               # asserts no React hydration errors after edits
```

---

## Deployment (Vercel)

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project → Import** the `disaster-ready` repository.
   Framework preset: **Next.js** (auto-detected). Build command: `next build`.
3. Add the environment variables above in **Project → Settings → Environment Variables**
   (Production + Preview + Development).
4. Deploy. The app is production-build compatible and PWA-ready.

---

## Project structure

```
app/                  Next.js App Router pages + API routes
  api/chat/           Gemini assistant (server-side only)
  dashboard/ planner/ kit/ guides/ map/ alerts/ assistant/ profile/ settings/
  login/ register/ forgot-password/
components/           Logo, Navbar, Footer, DashboardShell, UI primitives,
                      Charts (Recharts), MapView/LeafletMap, ThemeToggle, PwaRegister
lib/
  theme.tsx           Light/Dark/System theme system (no-flash init)
  i18n.tsx            English/Hindi dictionary architecture
  supabase.ts         Supabase client + demo-mode detection
  auth.ts             Auth service (Supabase Auth or labelled demo session)
  store.ts            Data layer: Supabase sync when connected, localStorage demo mode
  data.ts             Safety guides, demo alerts/resources, seed tasks & kit
  report.ts           PDF preparedness report generation
  types.ts            Shared TypeScript types
supabase/migrations/  SQL schema + RLS policies
public/               PWA icons, manifest icons, service worker
```

---

## Safety & honesty principles

- Demonstration alerts and map locations are **always labelled as demo data** and are
  never presented as real-time emergencies or verified facilities.
- The AI assistant provides **educational guidance only**: it cannot provide live alerts,
  dispatch services, or replace official instructions, and directs people in immediate
  danger to local emergency numbers.
- Safety guides are written for India, with Punjab-specific guidance, and summarise official
  Indian sources: NDMA, NDMA SACHET, NIDM, the India Meteorological Department (IMD), the
  Central Water Commission flood-forecasting portal and the Government of Punjab. Every guide
  lists those sources, distinguishes national guidance from Punjab-specific guidance, and
  links out for verification.
- In an emergency in India, call **112** and follow the current instructions of your district
  administration and local emergency authorities. The platform never presents US agencies or
  emergency numbers as local guidance.

---

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm run start      # run production build
npm run lint       # Next.js lint
npm run typecheck  # TypeScript check
```
