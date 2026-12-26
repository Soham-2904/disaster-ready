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

/**
 * Stable identifiers for tasks / kit items. A real UUID is required so the
 * same row can be upserted into PostgreSQL (uuid primary keys) when Supabase
 * is connected — otherwise local and remote rows could never be matched.
 */
export const uid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback for older browsers: RFC 4122 version 4 shape.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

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
  void syncPreferences(profile);
}

/* ── Remote sync status (real, observable, never faked) ───────────────── */

export type RemoteSyncState =
  | { state: "idle" }
  | { state: "syncing" }
  | { state: "synced"; at: string }
  | { state: "error"; message: string; at: string };

let syncState: RemoteSyncState = { state: "idle" };
const syncListeners = new Set<(s: RemoteSyncState) => void>();

function setSyncState(next: RemoteSyncState) {
  syncState = next;
  syncListeners.forEach((fn) => fn(next));
}

export function getSyncState(): RemoteSyncState {
  return syncState;
}

export function subscribeSync(fn: (s: RemoteSyncState) => void) {
  syncListeners.add(fn);
  fn(syncState);
  return () => {
    syncListeners.delete(fn);
  };
}

function markSynced() {
  setSyncState({ state: "synced", at: nowIso() });
}

function markSyncError(err: unknown) {
  const message =
    typeof err === "string"
      ? err
      : err instanceof Error
        ? err.message
        : "Unknown database error";
  setSyncState({ state: "error", message, at: nowIso() });
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Signed-in Supabase user id, or null in demo mode / signed out. */
async function remoteUserId(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getUser();
    if (error) return null;
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Rows whose id is not a UUID cannot be stored as `id` in PostgreSQL.
 * Those are omitted so Postgres generates one; everything the app creates
 * after this change uses crypto.randomUUID(), so local and remote ids match.
 */
function remoteId(id: string) {
  return isUuid(id) ? id : undefined;
}

async function syncProfile(profile: UserProfile) {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await remoteUserId();
  if (!uid) return;
  try {
    const { error } = await sb.from("profiles").upsert(
      {
        id: uid,
        display_name: profile.displayName,
        location: profile.location,
        household_size: profile.householdSize,
        updated_at: nowIso(),
      },
      { onConflict: "id" }
    );
    if (error) throw error;
    markSynced();
  } catch (err) {
    markSyncError(err);
  }
}

async function syncPreferences(profile: UserProfile) {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await remoteUserId();
  if (!uid) return;
  try {
    const { error } = await sb.from("user_preferences").upsert(
      {
        user_id: uid,
        theme: profile.theme,
        language: profile.language,
        notifications: profile.notifications,
        updated_at: nowIso(),
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
    markSynced();
  } catch (err) {
    markSyncError(err);
  }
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
  const uid = await remoteUserId();
  if (!uid) return;
  try {
    const rows = tasks.map((t) => ({
      ...(remoteId(t.id) ? { id: remoteId(t.id) } : {}),
      user_id: uid,
      title: t.title,
      category: t.category,
      priority: t.priority,
      completed: t.completed,
      notes: t.notes ?? null,
      updated_at: nowIso(),
    }));
    const { error: upsertError } = await sb
      .from("preparedness_tasks")
      .upsert(rows, { onConflict: "id" });
    if (upsertError) throw upsertError;

    // Remove rows deleted locally so the account matches the app.
    const keepIds = tasks.map((t) => t.id).filter(isUuid);
    let del = sb.from("preparedness_tasks").delete().eq("user_id", uid);
    if (keepIds.length > 0) del = del.not("id", "in", `(${keepIds.join(",")})`);
    const { error: deleteError } = await del;
    if (deleteError) throw deleteError;

    markSynced();
  } catch (err) {
    markSyncError(err);
  }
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
  const uid = await remoteUserId();
  if (!uid) return;
  try {
    const rows = items.map((i) => ({
      ...(remoteId(i.id) ? { id: remoteId(i.id) } : {}),
      user_id: uid,
      name: i.name,
      category: i.category,
      quantity: i.quantity,
      ready: i.ready,
      notes: i.notes ?? null,
      updated_at: nowIso(),
    }));
    const { error: upsertError } = await sb
      .from("emergency_kit_items")
      .upsert(rows, { onConflict: "id" });
    if (upsertError) throw upsertError;

    const keepIds = items.map((i) => i.id).filter(isUuid);
    let del = sb.from("emergency_kit_items").delete().eq("user_id", uid);
    if (keepIds.length > 0) del = del.not("id", "in", `(${keepIds.join(",")})`);
    const { error: deleteError } = await del;
    if (deleteError) throw deleteError;

    markSynced();
  } catch (err) {
    markSyncError(err);
  }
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
  const uid = await remoteUserId();
  if (!uid) return;
  try {
    if (slugs.length > 0) {
      const { error: upsertError } = await sb.from("saved_guides").upsert(
        slugs.map((guide_slug) => ({ user_id: uid, guide_slug })),
        { onConflict: "user_id,guide_slug" }
      );
      if (upsertError) throw upsertError;
    }

    let del = sb.from("saved_guides").delete().eq("user_id", uid);
    if (slugs.length > 0) del = del.not("guide_slug", "in", `(${slugs.map((s) => `"${s}"`).join(",")})`);
    const { error: deleteError } = await del;
    if (deleteError) throw deleteError;

    markSynced();
  } catch (err) {
    markSyncError(err);
  }
}

/* ── Restore from the signed-in account ───────────────────────────────── */

export interface RestoreResult {
  ok: boolean;
  message: string;
  restored: { tasks: number; kit: number; bookmarks: number; profile: boolean };
}

/**
 * Pull the signed-in user's records from Supabase into local storage.
 * Only called explicitly by the user (Settings → "Restore from my account"),
 * so it can never silently overwrite demo/offline work.
 * RLS ensures the queries can only ever return this user's own rows.
 */
export async function restoreFromAccount(): Promise<RestoreResult> {
  const empty = { tasks: 0, kit: 0, bookmarks: 0, profile: false };
  const sb = getSupabase();
  if (!sb) {
    return { ok: false, message: "Supabase is not configured.", restored: empty };
  }
  const uid = await remoteUserId();
  if (!uid) {
    return { ok: false, message: "Sign in with your Supabase account first.", restored: empty };
  }

  setSyncState({ state: "syncing" });
  try {
    const [tasksRes, kitRes, profilesRes, prefsRes, bookmarksRes] = await Promise.all([
      sb.from("preparedness_tasks").select("id,title,category,priority,completed,notes,created_at,updated_at").eq("user_id", uid),
      sb.from("emergency_kit_items").select("id,name,category,quantity,ready,notes,created_at,updated_at").eq("user_id", uid),
      sb.from("profiles").select("display_name,location,household_size").eq("id", uid).maybeSingle(),
      sb.from("user_preferences").select("theme,language,notifications").eq("user_id", uid).maybeSingle(),
      sb.from("saved_guides").select("guide_slug").eq("user_id", uid),
    ]);

    const firstError =
      tasksRes.error || kitRes.error || profilesRes.error || prefsRes.error || bookmarksRes.error;
    if (firstError) throw new Error(firstError.message);

    const restored = { ...empty };

    if (tasksRes.data && tasksRes.data.length > 0) {
      const tasks: PreparednessTask[] = tasksRes.data.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        category: r.category as PreparednessTask["category"],
        priority: r.priority as PreparednessTask["priority"],
        completed: Boolean(r.completed),
        notes: r.notes ?? undefined,
        createdAt: String(r.created_at ?? nowIso()),
        updatedAt: String(r.updated_at ?? nowIso()),
      }));
      write(KEYS.tasks, tasks);
      restored.tasks = tasks.length;
    }

    if (kitRes.data && kitRes.data.length > 0) {
      const items: KitItem[] = kitRes.data.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        category: r.category as KitItem["category"],
        quantity: Number(r.quantity ?? 1),
        ready: Boolean(r.ready),
        notes: r.notes ?? undefined,
        createdAt: String(r.created_at ?? nowIso()),
        updatedAt: String(r.updated_at ?? nowIso()),
      }));
      write(KEYS.kit, items);
      restored.kit = items.length;
    }

    if (bookmarksRes.data) {
      const slugs = bookmarksRes.data.map((r) => String(r.guide_slug));
      write(KEYS.bookmarks, slugs);
      restored.bookmarks = slugs.length;
    }

    if (profilesRes.data || prefsRes.data) {
      const current = loadProfile();
      const next: UserProfile = {
        ...current,
        displayName: profilesRes.data?.display_name ?? current.displayName,
        location: profilesRes.data?.location ?? current.location,
        householdSize: Number(profilesRes.data?.household_size ?? current.householdSize),
        theme: (prefsRes.data?.theme as UserProfile["theme"]) ?? current.theme,
        language: (prefsRes.data?.language as UserProfile["language"]) ?? current.language,
        notifications:
          (prefsRes.data?.notifications as UserProfile["notifications"]) ?? current.notifications,
      };
      write(KEYS.profile, next);
      restored.profile = Boolean(profilesRes.data || prefsRes.data);
    }

    markSynced();
    return {
      ok: true,
      message: `Restored from your account: ${restored.tasks} tasks, ${restored.kit} kit items, ${restored.bookmarks} saved guides.`,
      restored,
    };
  } catch (err) {
    markSyncError(err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Could not restore from your account.",
      restored: empty,
    };
  }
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
