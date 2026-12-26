"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  CheckSquare,
  Clock,
  Map as MapIcon,
  Package,
  ShieldCheck,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, CardHeader, DemoBanner, EmptyState, ProgressBar, StatCard } from "@/components/ui";
import { CategoryBars, ReadinessRadar, ReadinessTrend } from "@/components/Charts";
import { CATEGORY_LABELS, GUIDES } from "@/lib/data";
import { loadActivity, loadAlerts, loadBookmarks, loadKit, loadProfile, loadTasks, useLocalState } from "@/lib/store";
import { useSessionUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";
import type { TaskCategory } from "@/lib/types";

const TREND = [
  { week: "W1", score: 22 },
  { week: "W2", score: 31 },
  { week: "W3", score: 38 },
  { week: "W4", score: 47 },
  { week: "W5", score: 55 },
  { week: "W6", score: 61 },
  { week: "W7", score: 66 },
  { week: "W8", score: 72 },
];

const QUICK_ACTIONS = [
  { href: "/planner", icon: CheckSquare, label: "Open planner", text: "Update checklist tasks" },
  { href: "/kit", icon: Package, label: "Manage kit", text: "Check supplies & readiness" },
  { href: "/guides", icon: BookOpen, label: "Read guides", text: "Learn disaster safety" },
  { href: "/map", icon: MapIcon, label: "View map", text: "Find demo resources" },
  { href: "/assistant", icon: Bot, label: "Ask AI", text: "Get preparedness help" },
  { href: "/alerts", icon: Bell, label: "Alerts", text: "Review notifications" },
];

export default function DashboardPage() {
  const { user } = useSessionUser();
  const { t } = useLang();
  const { value: tasks } = useLocalState(loadTasks, () => {});
  const { value: kit } = useLocalState(loadKit, () => {});
  const { value: alerts } = useLocalState(loadAlerts, () => {});
  const { value: bookmarks } = useLocalState(loadBookmarks, () => {});
  const { value: activity } = useLocalState(loadActivity, () => {});
  const { value: profile } = useLocalState(loadProfile, () => {});

  const stats = useMemo(() => {
    const done = tasks.filter((x) => x.completed).length;
    const kitReady = kit.filter((x) => x.ready).length;
    const taskPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    const kitPct = kit.length ? Math.round((kitReady / kit.length) * 100) : 0;
    const score = Math.round((taskPct + kitPct) / 2);
    return { done, kitReady, taskPct, kitPct, score };
  }, [tasks, kit]);

  const categoryData = useMemo(() => {
    const cats = Object.keys(CATEGORY_LABELS) as TaskCategory[];
    return cats.map((c) => {
      const inCat = tasks.filter((x) => x.category === c);
      const done = inCat.filter((x) => x.completed).length;
      return {
        category: CATEGORY_LABELS[c].split(" ")[0],
        percent: inCat.length ? Math.round((done / inCat.length) * 100) : 0,
      };
    });
  }, [tasks]);

  const radarData = useMemo(
    () =>
      categoryData.map((d) => ({
        category: d.category,
        value: d.percent,
      })),
    [categoryData]
  );

  const recommended = tasks.filter((x) => !x.completed && x.priority === "high").slice(0, 3);
  const unread = alerts.filter((a) => !a.read).length;
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="Supabase is not configured. Your progress is saved locally in this browser. Add credentials to sync across devices." />
      )}

      {/* Welcome */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            {t("welcome")}, {user?.name ?? profile.displayName ?? "friend"}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <Clock size={14} aria-hidden /> {today}
            {profile.location && <> · {profile.location}</>}
          </p>
        </div>
        <Badge tone="teal">
          <ShieldCheck size={12} aria-hidden /> Preparedness score: {stats.score}%
        </Badge>
      </div>

      {/* Analytics cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Preparedness score" value={`${stats.score}%`} sub="Tasks + kit readiness" icon={<ShieldCheck size={20} />} tone="teal" />
        <StatCard label="Checklist tasks done" value={`${stats.done}/${tasks.length}`} sub={`${stats.taskPct}% complete`} icon={<CheckSquare size={20} />} tone="blue" />
        <StatCard label="Emergency kit ready" value={`${stats.kitReady}/${kit.length}`} sub={`${stats.kitPct}% of supplies ready`} icon={<Package size={20} />} tone="amber" />
        <StatCard label="Saved safety guides" value={`${bookmarks.length}`} sub="Bookmarked for offline reading" icon={<BookOpen size={20} />} tone="teal" />
      </div>

      {/* Charts */}
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Readiness trend" subtitle="Preparedness score over the last 8 weeks (demo trend)" />
          <div className="p-4">
            <ReadinessTrend data={TREND} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Category radar" subtitle="Completion by planner category" />
          <div className="p-4">
            <ReadinessRadar data={radarData} />
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Completion by category"
            subtitle="Where your preparedness stands today"
            action={
              <Link href="/planner" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
                Open planner <ArrowRight size={14} aria-hidden />
              </Link>
            }
          />
          <div className="p-4">
            <CategoryBars data={categoryData} />
          </div>
        </Card>

        {/* Recommended tasks */}
        <Card>
          <CardHeader title="Recommended next tasks" subtitle="High-priority and incomplete" />
          <div className="space-y-3 p-4">
            {recommended.length === 0 ? (
              <p className="text-sm text-muted">All high-priority tasks are complete. Great work!</p>
            ) : (
              recommended.map((task) => (
                <div key={task.id} className="rounded-xl bg-surface2 p-3.5">
                  <p className="text-sm font-medium text-ink">{task.title}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Badge tone="red">High priority</Badge>
                    <span className="text-[12px] text-muted">{CATEGORY_LABELS[task.category]}</span>
                  </div>
                </div>
              ))
            )}
            <Link href="/planner" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
              View all tasks <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        </Card>
      </div>

      {/* Quick actions */}
      <Card className="mt-5">
        <CardHeader title="Quick actions" subtitle="Jump straight to what you need" />
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_ACTIONS.map((a) => (
            <Link key={a.href} href={a.href} className="group flex items-center gap-3.5 rounded-xl border border-line bg-surface p-4 transition hover:border-accent hover:shadow-card">
              <span className="rounded-xl bg-[var(--accent-soft)] p-2.5 text-accent">
                <a.icon size={20} aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink">{a.label}</span>
                <span className="block text-[12px] text-muted">{a.text}</span>
              </span>
              <ArrowRight size={16} className="ml-auto text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
            </Link>
          ))}
        </div>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* Recent alerts */}
        <Card>
          <CardHeader
            title="Recent alerts"
            subtitle="Demonstration feed — not real-time emergency alerts"
            action={
              <Link href="/alerts" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
                Alert centre {unread > 0 && <Badge tone="red">{unread} new</Badge>}
              </Link>
            }
          />
          <ul className="divide-y divide-line">
            {alerts.slice(0, 3).map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-5 py-3.5">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.read ? "bg-line" : "bg-brand-red"}`} aria-hidden />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                  <p className="text-[12px] text-muted">
                    {new Date(a.issuedAt).toLocaleString()} · {a.source}
                  </p>
                </div>
                <Badge tone={a.severity === "warning" ? "amber" : "neutral"} className="ml-auto shrink-0 capitalize">
                  {a.severity}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader title="Recent activity" subtitle="Your latest preparedness actions" />
          {activity.length === 0 ? (
            <EmptyState
              icon={<Clock size={26} />}
              title="No activity yet"
              description="Complete a checklist task, mark a kit item ready, or bookmark a guide — your activity will appear here."
            />
          ) : (
            <ul className="divide-y divide-line">
              {activity.slice(0, 5).map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                  <Badge tone="neutral" className="capitalize">{e.kind}</Badge>
                  <span className="min-w-0 flex-1 truncate text-sm text-ink">{e.label}</span>
                  <span className="shrink-0 text-[12px] text-muted">
                    {new Date(e.at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Featured guides */}
      <Card className="mt-5">
        <CardHeader
          title="Featured safety guides"
          subtitle="Trusted guidance from official sources"
          action={
            <Link href="/guides" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
              All guides <ArrowRight size={14} aria-hidden />
            </Link>
          }
        />
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {GUIDES.filter((g) => g.featured).map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="rounded-xl border border-line bg-surface p-4 transition hover:border-accent hover:shadow-card">
              <Badge tone="teal" className="capitalize">{g.category}</Badge>
              <h3 className="mt-2.5 text-sm font-semibold text-ink">{g.title}</h3>
              <p className="mt-1 text-[12px] text-muted">{g.readMinutes} min read</p>
            </Link>
          ))}
        </div>
      </Card>

      {/* Overall progress */}
      <Card className="mt-5">
        <CardHeader title="Overall preparedness progress" subtitle="Combined checklist and kit completion" />
        <div className="grid gap-6 p-5 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="text-ink">Planner tasks</span>
              <span className="font-semibold text-muted">{stats.taskPct}%</span>
            </div>
            <ProgressBar value={stats.taskPct} tone="teal" />
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="text-ink">Emergency kit</span>
              <span className="font-semibold text-muted">{stats.kitPct}%</span>
            </div>
            <ProgressBar value={stats.kitPct} tone="blue" />
          </div>
        </div>
      </Card>
    </DashboardShell>
  );
}
