import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/* ── Design-system primitives ─────────────────────────────────────────── */

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-line bg-surface shadow-card",
        className
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "teal" | "blue" | "amber" | "red";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "bg-surface2 text-muted",
    teal: "bg-[var(--accent-soft)] text-accent",
    blue: "bg-[rgba(59,130,246,0.14)] text-accent2",
    amber: "bg-[var(--warn-soft)] text-brand-orange",
    red: "bg-[var(--danger-soft)] text-brand-red",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  className,
  tone = "teal",
}: {
  value: number;
  className?: string;
  tone?: "teal" | "blue" | "amber" | "red";
}) {
  const colors: Record<string, string> = {
    teal: "bg-brand-teal",
    blue: "bg-brand-blue",
    amber: "bg-brand-orange",
    red: "bg-brand-red",
  };
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-surface2", className)}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-500", colors[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "teal",
}: {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  tone?: "teal" | "blue" | "amber" | "red";
}) {
  const tones: Record<string, string> = {
    teal: "bg-[var(--accent-soft)] text-accent",
    blue: "bg-[rgba(59,130,246,0.14)] text-accent2",
    amber: "bg-[var(--warn-soft)] text-brand-orange",
    red: "bg-[var(--danger-soft)] text-brand-red",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-ink">{value}</p>
          {sub && <p className="mt-1 text-[12px] text-muted">{sub}</p>}
        </div>
        <span className={cn("rounded-xl p-2.5", tones[tone])}>{icon}</span>
      </div>
    </Card>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="rounded-2xl bg-surface2 p-4 text-muted">{icon}</span>
      <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function DemoBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-5 flex items-center gap-2.5 rounded-xl border border-brand-orange/40 bg-[var(--warn-soft)] px-4 py-3 text-[13px] text-ink"
    >
      <span className="h-2 w-2 shrink-0 animate-pulseDot rounded-full bg-brand-orange" aria-hidden />
      <span>
        <strong className="font-semibold">Demo mode.</strong> {message}
      </span>
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink shadow-card transition hover:bg-surface2 disabled:cursor-not-allowed disabled:opacity-50";

export const inputCls =
  "w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

export const labelCls = "mb-1.5 block text-[13px] font-medium text-ink";
