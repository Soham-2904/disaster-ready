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
| `GEMINI_MODEL` | Optional model override (default `gemini-1.5-flash`) | — |
| `NEXT_PUBLIC_SITE_URL` | Optional public URL for metadata | — |

> ⚠️ **Never** commit `.env.local`, API keys, or the Supabase **service-role** key.
> The service-role key is never used by this app.

---

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (the project owner connects
   their own project — no organisation permissions are required).
2. Open **SQL Editor → New query**, paste the contents of
   [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   and run it. This creates all tables, indexes, triggers and Row Level Security policies.
3. Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` into `.env.local`.
4. (Optional) In **Authentication → Providers → Email**, configure email confirmation and
   password-reset redirect URLs (`<your-site>/login`).
5. Restart the dev server. The app detects the credentials and switches from demo mode to
   connected mode automatically.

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
