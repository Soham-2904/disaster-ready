"use client";

import { useMemo, useState } from "react";
import { Bell, BellOff, Info } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, DemoBanner, EmptyState, SectionTitle } from "@/components/ui";
import { loadAlerts, saveAlertRead, useLocalState } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/cn";
import type { DemoAlert, Severity } from "@/lib/types";

const SEVERITY_TONE: Record<Severity, "neutral" | "blue" | "amber" | "red"> = {
  informational: "neutral",
  advisory: "blue",
  warning: "amber",
  critical: "red",
};

const FILTERS: (Severity | "all")[] = ["all", "informational", "advisory", "warning", "critical"];

export default function AlertsPage() {
  const { value: alerts, update } = useLocalState(loadAlerts, saveAlertRead);
  const [filter, setFilter] = useState<Severity | "all">("all");

  const visible = useMemo(
    () => alerts.filter((a) => filter === "all" || a.severity === filter),
    [alerts, filter]
  );

  const unread = alerts.filter((a) => !a.read).length;

  const markRead = (id: string) =>
    update((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
  const markAllRead = () => update((prev) => prev.map((a) => ({ ...a, read: true })));

  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="These are demonstration alerts, not real-time emergency notifications. Verified official feeds will be integrated in production." />
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="Alert & Notification Centre"
          subtitle="Severity-based alerts with history and read states. Demonstration feed."
        />
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="mb-6 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition hover:bg-surface2"
          >
            Mark all as read ({unread})
          </button>
        )}
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Severity filters">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[13px] font-medium capitalize transition",
              filter === f ? "border-accent bg-[var(--accent-soft)] text-accent" : "border-line bg-surface text-muted hover:text-ink"
            )}
          >
            {f === "all" ? "All severities" : f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BellOff size={28} />}
            title="No alerts at this severity"
            description="No demonstration alerts match this filter. When official alert feeds are connected, verified alerts will appear here with full source attribution."
          />
        </Card>
      ) : (
        <ul className="space-y-4">
          {visible.map((a: DemoAlert) => (
            <li
              key={a.id}
              className={cn(
                "rounded-2xl border bg-surface p-5 shadow-card transition",
                a.read ? "border-line opacity-75" : "border-accent/50"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      a.severity === "critical" && "bg-[var(--danger-soft)] text-brand-red",
                      a.severity === "warning" && "bg-[var(--warn-soft)] text-brand-orange",
                      a.severity === "advisory" && "bg-[rgba(59,130,246,0.14)] text-accent2",
                      a.severity === "informational" && "bg-surface2 text-muted"
                    )}
                  >
                    {a.severity === "informational" ? <Info size={18} aria-hidden /> : <Bell size={18} aria-hidden />}
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold text-ink">{a.title}</h2>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {new Date(a.issuedAt).toLocaleString()} · {a.source} · {a.category}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={SEVERITY_TONE[a.severity]} className="capitalize">
                    {a.severity}
                  </Badge>
                  <Badge tone="amber">Demo</Badge>
                  {!a.read && <Badge tone="red">New</Badge>}
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">{a.description}</p>
              {!a.read && (
                <button
                  type="button"
                  onClick={() => markRead(a.id)}
                  className="mt-3 rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink transition hover:bg-surface2"
                >
                  Mark as read
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-[13px] italic text-muted">
        Alert history is stored locally in demo mode. In production, alerts will be delivered
        from verified official sources with issuing-authority references.
      </p>
    </DashboardShell>
  );
}
