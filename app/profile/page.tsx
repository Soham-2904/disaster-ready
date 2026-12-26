"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Bookmark, CheckSquare, Download, Package, Save } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, CardHeader, DemoBanner, SectionTitle, btnPrimary, inputCls, labelCls } from "@/components/ui";
import { GUIDES } from "@/lib/data";
import { loadBookmarks, loadKit, loadProfile, loadTasks, saveProfile, useLocalState } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { IntegrationStatus } from "@/components/IntegrationStatus";
import { useSessionUser } from "@/lib/auth";
import { generateReportPdf } from "@/lib/report";

export default function ProfilePage() {
  const { user } = useSessionUser();
  const { value: profile, update: setProfile } = useLocalState(loadProfile, saveProfile);
  const { value: tasks } = useLocalState(loadTasks, () => {});
  const { value: kit } = useLocalState(loadKit, () => {});
  const { value: bookmarks } = useLocalState(loadBookmarks, () => {});
  const [saved, setSaved] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);

  const savedGuides = GUIDES.filter((g) => bookmarks.includes(g.slug));
  const taskDone = tasks.filter((t) => t.completed).length;
  const kitReady = kit.filter((i) => i.ready).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setProfile((p) => ({ ...p, displayName: p.displayName.trim() || "Demo User" }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  const downloadReport = async () => {
    setReportBusy(true);
    try {
      await generateReportPdf({
        name: profile.displayName,
        email: user?.email ?? profile.email,
        tasks,
        kit,
        savedGuides: savedGuides.map((g) => g.title),
      });
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="Profile changes are saved locally in this browser. Connect Supabase to store them in your account." />
      )}
      <SectionTitle title="Your Profile" subtitle="Personal information, saved content and preparedness history." />

      <div className="mb-5">
        <IntegrationStatus compact />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Personal information" subtitle="Shown across your dashboard" />
          <form onSubmit={submit} className="space-y-4 p-5">
            <div>
              <label htmlFor="displayName" className={labelCls}>Display name</label>
              <input
                id="displayName"
                value={profile.displayName}
                onChange={(e) => setProfile((p) => ({ ...p, displayName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="email" className={labelCls}>Email</label>
              <input id="email" type="email" value={user?.email ?? profile.email} disabled className={inputCls + " opacity-60"} />
              <p className="mt-1 text-[12px] text-muted">Email is managed by your account provider and cannot be changed here.</p>
            </div>
            <div>
              <label htmlFor="location" className={labelCls}>Location (city / region)</label>
              <input
                id="location"
                value={profile.location}
                onChange={(e) => setProfile((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Oslo"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="household" className={labelCls}>Household size</label>
              <input
                id="household"
                type="number"
                min={1}
                max={30}
                value={profile.householdSize}
                onChange={(e) => setProfile((p) => ({ ...p, householdSize: Math.max(1, Number(e.target.value) || 1) }))}
                className={inputCls}
              />
            </div>
            <div className="flex items-center gap-3">
              <button type="submit" className={btnPrimary}>
                <Save size={15} aria-hidden /> Save profile
              </button>
              {saved && <span role="status" className="text-sm text-accent">Saved ✓</span>}
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Preparedness history" subtitle="Your progress at a glance" />
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between rounded-xl bg-surface2 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm text-ink">
                  <CheckSquare size={16} className="text-accent" aria-hidden /> Tasks completed
                </span>
                <Badge tone="teal">{taskDone}/{tasks.length}</Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-surface2 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm text-ink">
                  <Package size={16} className="text-accent2" aria-hidden /> Kit supplies ready
                </span>
                <Badge tone="blue">{kitReady}/{kit.length}</Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-surface2 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm text-ink">
                  <Bookmark size={16} className="text-brand-orange" aria-hidden /> Saved guides
                </span>
                <Badge tone="amber">{savedGuides.length}</Badge>
              </div>
              <button
                type="button"
                onClick={downloadReport}
                disabled={reportBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface2 disabled:opacity-50"
              >
                <Download size={15} aria-hidden />
                {reportBusy ? "Generating PDF…" : "Download preparedness report (PDF)"}
              </button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Saved guides" subtitle="Available offline on this device" />
            {savedGuides.length === 0 ? (
              <p className="p-5 text-sm text-muted">
                No saved guides yet.{" "}
                <Link href="/guides" className="font-semibold text-accent hover:underline">
                  Browse the guide library
                </Link>{" "}
                and bookmark the ones you want to keep.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {savedGuides.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/guides/${g.slug}`} className="flex items-center justify-between px-5 py-3 text-sm text-ink transition hover:bg-surface2">
                      <span>{g.title}</span>
                      <Badge tone="teal" className="capitalize">{g.category}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
