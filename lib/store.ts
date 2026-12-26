"use client";

import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { DEFAULT_KIT, DEFAULT_TASKS, DEMO_ALERTS } from "./data";
import type {
  ActivityEntry,
  DemoAlert,
  KitItem,
  PreparednessTask,
  UserProfile,
} from "./types";

/**
 * Data layer.
 *
 * - When Supabase is configured AND a user is signed in, reads/writes go to
 *   PostgreSQL (tables defined in supabase/migrations).
 * - Otherwise the app runs in demo mode: data persists in localStorage and
 *   the UI clearly labels itself as demo. Nothing is ever claimed to be
 *   saved remotely when it is not.
 */

const KEYS = {
  tasks: "dr-tasks",
  kit: "dr-kit",
  alerts: "dr-alerts",
  bookmarks: "dr-bookmarks",
  profile: "dr-profile",
  activity: "dr-activity",
  demoUser: "dr-demo-user",
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / private mode — fail silently */
  }
}

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36);

export const nowIso = () => new Date().toISOString();

/* ── Demo session (explicitly NOT Supabase authentication) ────────────── */

export interface DemoUser {
  name: string;
  email: string;
}

export function getDemoUser(): DemoUser | null {
  return read<DemoUser | null>(KEYS.demoUser, null);
}

export function setDemoUser(user: DemoUser | null) {
  write(KEYS.demoUser, user);
}

/* ── Profile ──────────────────────────────────────────────────────────── */

export const DEFAULT_PROFILE: UserProfile = {
  displayName: "Demo User",
  email: "demo@disasterready.local",
  location: "",
  householdSize: 4,
  language: "en",
  theme: "system",
  notifications: { alerts: true, weeklyDigest: false, preparednessReminders: true },
};

export function loadProfile(): UserProfile {
  return { ...DEFAULT_PROFILE, ...read<UserProfile>(KEYS.profile, DEFAULT_PROFILE) };
}

export function saveProfile(profile: UserProfile) {
  write(KEYS.profile, profile);
  void syncProfile(profile);
}

async function syncProfile(profile: UserProfile) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("profiles").upsert({
    id: data.user.id,
    display_name: profile.displayName,
    location: profile.location,
    household_size: profile.householdSize,
    updated_at: nowIso(),
  });
}

/* ── Tasks ────────────────────────────────────────────────────────────── */

export function loadTasks(): PreparednessTask[] {
  return read<PreparednessTask[]>(KEYS.tasks, DEFAULT_TASKS);
}

export function saveTasks(tasks: PreparednessTask[]) {
  write(KEYS.tasks, tasks);
  void syncTasks(tasks);
}

async function syncTasks(tasks: PreparednessTask[]) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("preparedness_tasks").upsert(
    tasks.map((t) => ({
      id: t.id.length > 36 ? undefined : t.id,
      user_id: data.user.id,
      title: t.title,
      category: t.category,
      priority: t.priority,
      completed: t.completed,
      notes: t.notes ?? null,
      updated_at: nowIso(),
    }))
  );
}

/* ── Kit ──────────────────────────────────────────────────────────────── */

export function loadKit(): KitItem[] {
  return read<KitItem[]>(KEYS.kit, DEFAULT_KIT);
}

export function saveKit(items: KitItem[]) {
  write(KEYS.kit, items);
  void syncKit(items);
}

async function syncKit(items: KitItem[]) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("emergency_kit_items").upsert(
    items.map((i) => ({
      id: i.id.length > 36 ? undefined : i.id,
      user_id: data.user.id,
      name: i.name,
      category: i.category,
      quantity: i.quantity,
      ready: i.ready,
      notes: i.notes ?? null,
      updated_at: nowIso(),
    }))
  );
}

/* ── Alerts (demo feed; read state persisted locally) ─────────────────── */

export function loadAlerts(): DemoAlert[] {
  const readIds = read<string[]>(KEYS.alerts, ["a3", "a4", "a5"]);
  return DEMO_ALERTS.map((a) => ({ ...a, read: readIds.includes(a.id) }));
}

export function saveAlertRead(alerts: DemoAlert[]) {
  write(
    KEYS.alerts,
    alerts.filter((a) => a.read).map((a) => a.id)
  );
}

/* ── Bookmarks ────────────────────────────────────────────────────────── */

export function loadBookmarks(): string[] {
  return read<string[]>(KEYS.bookmarks, []);
}

export function saveBookmarks(slugs: string[]) {
  write(KEYS.bookmarks, slugs);
  void syncBookmarks(slugs);
}

async function syncBookmarks(slugs: string[]) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("saved_guides").upsert(
    slugs.map((guide_slug) => ({ user_id: data.user.id, guide_slug }))
  );
}

/* ── Activity log ─────────────────────────────────────────────────────── */

export function loadActivity(): ActivityEntry[] {
  return read<ActivityEntry[]>(KEYS.activity, []);
}

export function logActivity(kind: ActivityEntry["kind"], label: string) {
  const entries = loadActivity();
  entries.unshift({ id: uid(), kind, label, at: nowIso() });
  write(KEYS.activity, entries.slice(0, 30));
}

/* ── React hook: useLocalState ────────────────────────────────────────── */

export function useLocalState<T>(loader: () => T, saver: (v: T) => void) {
  const [value, setValue] = useState<T>(loader);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setValue(loader());
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      saver(v);
      return v;
    });
  };

  return { value, update, hydrated };
}

export { isSupabaseConfigured };
