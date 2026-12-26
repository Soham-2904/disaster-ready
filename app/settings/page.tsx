"use client";

import { useEffect, useState } from "react";
import { Bell, Download, Languages, Monitor, Moon, Sun, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Card, CardHeader, DemoBanner, SectionTitle } from "@/components/ui";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { useLang, type Lang } from "@/lib/i18n";
import { loadProfile, saveProfile, useLocalState } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { IntegrationStatus } from "@/components/IntegrationStatus";
import { restoreFromAccount, subscribeSync, type RemoteSyncState } from "@/lib/store";
import { cn } from "@/lib/cn";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun; text: string }[] = [
  { value: "light", label: "Light", icon: Sun, text: "Clean white surfaces" },
  { value: "dark", label: "Dark", icon: Moon, text: "Premium navy surfaces" },
  { value: "system", label: "System", icon: Monitor, text: "Follow your device" },
];

export default function SettingsPage() {
  const { mode, setMode } = useTheme();
  const { lang, setLang } = useLang();
  const { value: profile, update: setProfile } = useLocalState(loadProfile, saveProfile);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [sync, setSync] = useState<RemoteSyncState>({ state: "idle" });

  useEffect(() => subscribeSync(setSync), []);

  const restore = async () => {
    setRestoring(true);
    setRestoreResult(null);
    const result = await restoreFromAccount();
    setRestoreResult({ ok: result.ok, message: result.message });
    setRestoring(false);
    if (result.ok) window.setTimeout(() => window.location.reload(), 1500);
  };

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstallPrompt(null);
  };

  const clearLocalData = () => {
    const keep = ["dr-theme", "dr-lang"];
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("dr-") && !keep.includes(k)) toRemove.push(k);
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
    setCleared(true);
    window.setTimeout(() => window.location.reload(), 1200);
  };

  const notif = profile.notifications;

  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="Preferences are stored locally in this browser. Connect Supabase to sync them to your account." />
      )}
      <SectionTitle title="Settings" subtitle="Theme, language, notifications and app preferences." />

      <div className="mb-5">
        <IntegrationStatus />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Theme */}
        <Card>
          <CardHeader title="Appearance" subtitle="Light, dark or follow your system" />
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            {THEME_OPTIONS.map(({ value, label, icon: Icon, text }) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                aria-pressed={mode === value}
                className={cn(
                  "rounded-xl border p-4 text-left transition",
                  mode === value
                    ? "border-accent bg-[var(--accent-soft)]"
                    : "border-line bg-surface hover:bg-surface2"
                )}
              >
                <Icon size={20} className={mode === value ? "text-accent" : "text-muted"} aria-hidden />
                <p className="mt-2 text-sm font-semibold text-ink">{label}</p>
                <p className="text-[12px] text-muted">{text}</p>
              </button>
            ))}
          </div>
        </Card>

        {/* Language */}
        <Card>
          <CardHeader title="Language" subtitle="Interface language (more languages coming soon)" />
          <div className="flex flex-wrap gap-3 p-5">
            {(
              [
                { value: "en" as Lang, label: "English", icon: Languages },
                { value: "hi" as Lang, label: "हिन्दी (Hindi)", icon: Languages },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setLang(value)}
                aria-pressed={lang === value}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition",
                  lang === value
                    ? "border-accent bg-[var(--accent-soft)] text-accent"
                    : "border-line bg-surface text-ink hover:bg-surface2"
                )}
              >
                <Icon size={15} aria-hidden /> {label}
              </button>
            ))}
          </div>
          <p className="px-5 pb-5 text-[12px] text-muted">
            English is fully translated; Hindi covers core navigation. Additional languages
            can be added via the dictionary in <code>lib/i18n.tsx</code>.
          </p>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader title="Notification preferences" subtitle="Control what DisasterReady tells you" />
          <div className="space-y-4 p-5">
            {(
              [
                { key: "alerts" as const, label: "Emergency alerts", text: "Receive severity-based alert notifications" },
                { key: "weeklyDigest" as const, label: "Weekly digest", text: "A weekly summary of your preparedness progress" },
                { key: "preparednessReminders" as const, label: "Preparedness reminders", text: "Gentle nudges to review your kit and plan" },
              ] as const
            ).map((n) => (
              <label key={n.key} className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={notif[n.key]}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      notifications: { ...p.notifications, [n.key]: e.target.checked },
                    }))
                  }
                  className="mt-1 h-4 w-4 accent-teal-500"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">{n.label}</span>
                  <span className="block text-[12px] text-muted">{n.text}</span>
                </span>
              </label>
            ))}
          </div>
        </Card>

        {/* App / PWA */}
        <Card>
          <CardHeader title="App & data" subtitle="Install DisasterReady and manage local data" />
          <div className="space-y-3 p-5">
            {installed ? (
              <p className="flex items-center gap-2 text-sm text-accent">
                <Download size={15} aria-hidden /> DisasterReady is installed on this device.
              </p>
            ) : installPrompt ? (
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                <Download size={15} aria-hidden /> Install DisasterReady (PWA)
              </button>
            ) : (
              <p className="text-sm text-muted">
                To install DisasterReady as an app, use your browser's “Add to Home Screen”
                option. Saved guides remain available offline.
              </p>
            )}
            <div className="flex items-center gap-2 text-sm text-muted">
              <Bell size={15} aria-hidden />
              Offline mode: previously visited guides are cached by the service worker.
            </div>
            <button
              type="button"
              onClick={clearLocalData}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-red/40 bg-[var(--danger-soft)] px-4 py-2.5 text-sm font-semibold text-brand-red transition hover:opacity-80"
            >
              <Trash2 size={15} aria-hidden /> Clear local demo data
            </button>
            {cleared && <p role="status" className="text-sm text-accent">Local data cleared — reloading…</p>}
          </div>
        </Card>

        {/* Account sync (Supabase only) */}
        <Card>
          <CardHeader
            title="Account sync"
            subtitle="Pull your saved records from your Supabase account"
          />
          <div className="space-y-3 p-5">
            <p className="text-[13px] leading-relaxed text-muted">
              Checklist tasks, kit items, saved guides and preferences are written to your
              account whenever you change them while signed in. Use this to restore them on a
              new device or after clearing browser data.
            </p>
            <button
              type="button"
              onClick={() => void restore()}
              disabled={restoring || !isSupabaseConfigured}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} aria-hidden />
              {restoring ? "Restoring…" : "Restore from my account"}
            </button>
            {!isSupabaseConfigured && (
              <p className="text-[12.5px] text-muted">
                Supabase is not configured, so there is no account to restore from. Everything
                stays in this browser.
              </p>
            )}
            {restoreResult && (
              <p
                role="status"
                className={`text-[13px] ${restoreResult.ok ? "text-accent" : "text-brand-red"}`}
              >
                {restoreResult.message}
                {restoreResult.ok ? " Reloading…" : ""}
              </p>
            )}
            <p className="text-[12px] text-muted">
              Last remote write:{" "}
              {sync.state === "synced" && `succeeded at ${new Date(sync.at).toLocaleTimeString()}`}
              {sync.state === "syncing" && "in progress…"}
              {sync.state === "idle" && "none in this session"}
              {sync.state === "error" && (
                <span className="text-brand-red">failed — {sync.message}</span>
              )}
            </p>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
