-- ─────────────────────────────────────────────────────────────────────────────
-- DisasterReady 2.0 — Initial schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
--
-- Design principles:
--   * Every private table is owned by a single user (user_id → auth.users).
--   * Row Level Security is enabled on ALL tables; users can only access
--     their own rows. Public educational content lives in code (lib/data.ts),
--     never mixed with private records.
--   * demo_alerts is a read-only demonstration feed (no user_id).
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. profiles ──────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  location text not null default '',
  household_size integer not null default 1 check (household_size between 1 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── 2. preparedness_tasks ────────────────────────────────────────────────────
create table if not exists public.preparedness_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  category text not null check (category in (
    'communication','supplies','documents','household','medical','transport'
  )),
  priority text not null default 'medium' check (priority in ('high','medium','low')),
  completed boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists preparedness_tasks_user_idx
  on public.preparedness_tasks (user_id);
create index if not exists preparedness_tasks_user_category_idx
  on public.preparedness_tasks (user_id, category);

-- ── 3. emergency_kit_items ───────────────────────────────────────────────────
create table if not exists public.emergency_kit_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  category text not null check (category in (
    'food-water','first-aid','lighting','documents','communication','hygiene'
  )),
  quantity integer not null default 1 check (quantity >= 1),
  ready boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists emergency_kit_items_user_idx
  on public.emergency_kit_items (user_id);
create index if not exists emergency_kit_items_user_category_idx
  on public.emergency_kit_items (user_id, category);

-- ── 4. user_preferences ──────────────────────────────────────────────────────
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  language text not null default 'en' check (language in ('en','hi')),
  notifications jsonb not null default
    '{"alerts": true, "weeklyDigest": false, "preparednessReminders": true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── 5. saved_guides ──────────────────────────────────────────────────────────
create table if not exists public.saved_guides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  guide_slug text not null,
  created_at timestamptz not null default now(),
  unique (user_id, guide_slug)
);
create index if not exists saved_guides_user_idx
  on public.saved_guides (user_id);

-- ── 6. user_activity ─────────────────────────────────────────────────────────
create table if not exists public.user_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('task','kit','guide','alert','system')),
  label text not null,
  created_at timestamptz not null default now()
);
create index if not exists user_activity_user_created_idx
  on public.user_activity (user_id, created_at desc);

-- ── 7. demo_alerts (read-only demonstration feed — NOT real alerts) ──────────
create table if not exists public.demo_alerts (
  id text primary key,
  title text not null,
  description text not null,
  severity text not null check (severity in (
    'informational','advisory','warning','critical'
  )),
  category text not null,
  issued_at timestamptz not null,
  source text not null default 'DisasterReady demo feed',
  is_demo boolean not null default true
);

-- Seed the demonstration alerts (clearly labelled; never real-time data).
insert into public.demo_alerts (id, title, description, severity, category, issued_at, source, is_demo)
values
  ('a1', 'Demonstration: Heavy rain advisory — riverine areas',
   'DEMO DATA. In a live deployment this card would carry a verified official warning.',
   'advisory', 'Flood', '2026-12-25T08:30:00Z', 'DisasterReady demo feed', true),
  ('a2', 'Demonstration: Heatwave preparedness reminder',
   'DEMO DATA. Seasonal preparedness reminders would appear here once connected to official feeds.',
   'informational', 'Preparedness', '2026-12-24T10:00:00Z', 'DisasterReady demo feed', true),
  ('a3', 'Demonstration: Severe thunderstorm watch — coastal districts',
   'DEMO DATA. A watch means conditions are favourable for severe weather.',
   'warning', 'Storm', '2026-12-23T14:15:00Z', 'DisasterReady demo feed', true),
  ('a4', 'Demonstration: Air quality advisory — smoke haze',
   'DEMO DATA. Air-quality advisories would be sourced from the national environmental agency.',
   'advisory', 'Wildfire', '2026-12-22T07:45:00Z', 'DisasterReady demo feed', true),
  ('a5', 'Demonstration: Earthquake drill scheduled',
   'DEMO DATA. Community drills are announced here in production.',
   'informational', 'Earthquake', '2026-12-20T09:00:00Z', 'DisasterReady demo feed', true)
on conflict (id) do nothing;

-- ── updated_at trigger ───────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated on public.preparedness_tasks;
create trigger trg_tasks_updated before update on public.preparedness_tasks
  for each row execute function public.set_updated_at();

drop trigger if exists trg_kit_updated on public.emergency_kit_items;
create trigger trg_kit_updated before update on public.emergency_kit_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_prefs_updated on public.user_preferences;
create trigger trg_prefs_updated before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ── Auto-create a profile row when a user signs up ───────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Row Level Security ───────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.preparedness_tasks enable row level security;
alter table public.emergency_kit_items enable row level security;
alter table public.user_preferences enable row level security;
alter table public.saved_guides enable row level security;
alter table public.user_activity enable row level security;
alter table public.demo_alerts enable row level security;

-- Private tables: users can only see/modify their own rows.
create policy "own rows select" on public.profiles
  for select using (auth.uid() = id);
create policy "own rows insert" on public.profiles
  for insert with check (auth.uid() = id);
create policy "own rows update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "own rows delete" on public.profiles
  for delete using (auth.uid() = id);

create policy "own rows select" on public.preparedness_tasks
  for select using (auth.uid() = user_id);
create policy "own rows insert" on public.preparedness_tasks
  for insert with check (auth.uid() = user_id);
create policy "own rows update" on public.preparedness_tasks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows delete" on public.preparedness_tasks
  for delete using (auth.uid() = user_id);

create policy "own rows select" on public.emergency_kit_items
  for select using (auth.uid() = user_id);
create policy "own rows insert" on public.emergency_kit_items
  for insert with check (auth.uid() = user_id);
create policy "own rows update" on public.emergency_kit_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows delete" on public.emergency_kit_items
  for delete using (auth.uid() = user_id);

create policy "own rows select" on public.user_preferences
  for select using (auth.uid() = user_id);
create policy "own rows insert" on public.user_preferences
  for insert with check (auth.uid() = user_id);
create policy "own rows update" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows delete" on public.user_preferences
  for delete using (auth.uid() = user_id);

create policy "own rows select" on public.saved_guides
  for select using (auth.uid() = user_id);
create policy "own rows insert" on public.saved_guides
  for insert with check (auth.uid() = user_id);
create policy "own rows update" on public.saved_guides
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows delete" on public.saved_guides
  for delete using (auth.uid() = user_id);

create policy "own rows select" on public.user_activity
  for select using (auth.uid() = user_id);
create policy "own rows insert" on public.user_activity
  for insert with check (auth.uid() = user_id);
create policy "own rows update" on public.user_activity
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows delete" on public.user_activity
  for delete using (auth.uid() = user_id);

-- Demo alerts: readable by everyone (including anon), writable by nobody via API.
create policy "demo alerts readable" on public.demo_alerts
  for select using (true);
