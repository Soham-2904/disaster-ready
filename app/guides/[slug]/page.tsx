"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Clock,
  ExternalLink,
  HeartPulse,
  Home,
  Info,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, EmptyState, ProgressBar, btnSecondary } from "@/components/ui";
import { GUIDES } from "@/lib/data";
import { logActivity, loadBookmarks, saveBookmarks, useLocalState } from "@/lib/store";
import { cn } from "@/lib/cn";

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Info;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-6">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold text-ink">
        <span className="rounded-xl bg-[var(--accent-soft)] p-2 text-accent">
          <Icon size={18} aria-hidden />
        </span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function GuideDetailPage({ params }: { params: { slug: string } }) {
  const { slug } = params;
  const guide = GUIDES.find((g) => g.slug === slug);
  const { value: bookmarks, update: setBookmarks } = useLocalState(loadBookmarks, saveBookmarks);
  const [progress, setProgress] = useState(0);

  // Reading progress based on scroll position.
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      setProgress(total > 0 ? Math.min(100, Math.round((el.scrollTop / total) * 100)) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!guide) {
    return (
      <DashboardShell>
        <Card>
          <EmptyState
            icon={<Info size={28} />}
            title="Guide not found"
            description="This safety guide does not exist or may have been moved. Browse the full library instead."
            action={
              <Link href="/guides" className={btnSecondary}>
                <ArrowLeft size={15} aria-hidden /> Back to guides
              </Link>
            }
          />
        </Card>
      </DashboardShell>
    );
  }

  const saved = bookmarks.includes(guide.slug);
  const related = GUIDES.filter((g) => g.slug !== guide.slug && g.category === guide.category)
    .concat(GUIDES.filter((g) => g.slug !== guide.slug && g.category !== guide.category))
    .slice(0, 3);

  const toggleBookmark = () => {
    setBookmarks(saved ? bookmarks.filter((s) => s !== guide.slug) : [...bookmarks, guide.slug]);
    logActivity("guide", `${saved ? "Removed bookmark" : "Bookmarked"}: ${guide.title}`);
  };

  return (
    <DashboardShell>
      {/* Reading progress */}
      <div className="fixed inset-x-0 top-0 z-50 h-1 bg-surface2 lg:left-64" aria-hidden>
        <div className="h-full bg-gradient-to-r from-brand-teal to-brand-blue transition-all" style={{ width: `${progress}%` }} />
      </div>

      <Link href="/guides" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent">
        <ArrowLeft size={15} aria-hidden /> All guides
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal" className="capitalize">{guide.category === "storm" ? "Storms" : guide.category}</Badge>
            <span className="inline-flex items-center gap-1 text-[12px] text-muted">
              <Clock size={12} aria-hidden /> {guide.readMinutes} min read
            </span>
            <span className="text-[12px] text-muted">Updated {guide.updatedAt}</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">{guide.title}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{guide.summary}</p>
        </div>
        <button
          type="button"
          onClick={toggleBookmark}
          aria-pressed={saved}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition",
            saved ? "border-accent bg-[var(--accent-soft)] text-accent" : "border-line bg-surface text-ink hover:bg-surface2"
          )}
        >
          {saved ? <BookmarkCheck size={16} aria-hidden /> : <Bookmark size={16} aria-hidden />}
          {saved ? "Saved" : "Save for offline"}
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <span className="text-[12px] font-medium text-muted">Reading progress</span>
        <ProgressBar value={progress} className="max-w-xs" tone="teal" />
        <span className="text-[12px] text-muted">{progress}%</span>
      </div>

      {saved && (
        <p className="mt-4 rounded-xl border border-line bg-surface2 px-4 py-3 text-[13px] text-muted">
          This guide is saved on your device and available offline. Cached content may become
          outdated — always check official sources for the latest guidance.
        </p>
      )}

      <div className="mt-6 grid gap-5">
        <Section icon={Info} title="Overview">
          <p className="text-sm leading-relaxed text-ink">{guide.overview}</p>
        </Section>

        <Section icon={AlertTriangle} title="Causes & characteristics">
          <BulletList items={guide.causes} />
        </Section>

        <Section icon={Home} title="Preparation recommendations">
          <BulletList items={guide.preparation} />
        </Section>

        <Section icon={ShieldCheck} title="General safety guidance">
          <BulletList items={guide.safety} />
        </Section>

        <Section icon={RefreshCw} title="Recovery information">
          <BulletList items={guide.recovery} />
        </Section>

        <Section icon={HeartPulse} title="Common misconceptions">
          <div className="space-y-4">
            {guide.misconceptions.map((m, i) => (
              <div key={i} className="rounded-xl bg-surface2 p-4">
                <p className="text-sm font-semibold text-ink">
                  <span className="text-brand-red">Myth:</span> {m.claim}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  <span className="font-semibold text-accent">Reality:</span> {m.reality}
                </p>
              </div>
            ))}
          </div>
        </Section>

        <Section icon={ExternalLink} title="Official Indian information sources">
          <p className="text-[13px] leading-relaxed text-muted">
            Guidance in this guide is summarised from the official Indian sources below. National
            guidance applies across India; Punjab-specific guidance comes from the Government of
            Punjab. All links open in a new tab.
          </p>

          {(["national", "punjab"] as const).map((scope) => {
            const list = guide.sources.filter((s) => s.scope === scope);
            if (list.length === 0) return null;
            return (
              <div key={scope} className="mt-4">
                <h3 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wide text-ink">
                  <span
                    aria-hidden
                    className={`inline-block h-2 w-2 rounded-full ${
                      scope === "punjab" ? "bg-brand-orange" : "bg-brand-teal"
                    }`}
                  />
                  {scope === "punjab" ? "Punjab-specific guidance" : "National guidance (India)"}
                </h3>
                <ul className="mt-2.5 space-y-2.5">
                  {list.map((s) => (
                    <li key={s.url} className="rounded-xl border border-line bg-surface2 px-3.5 py-3">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 text-[13.5px] font-semibold text-accent hover:underline"
                      >
                        <span>{s.org}</span>
                        <ExternalLink size={13} className="mt-0.5 shrink-0" aria-hidden />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                      <p className="mt-0.5 text-[13px] font-medium text-ink">{s.title}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{s.why}</p>
                      <p className="mt-1 break-all text-[11px] text-muted">{s.url}</p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          <p className="mt-4 text-[12px] italic text-muted">
            In an emergency in India, call 112. Always follow the current instructions of your
            district administration and local emergency authorities — this guide is educational
            and is not a live warning service.
          </p>
        </Section>
      </div>

      {/* Related guides */}
      <h2 className="mb-4 mt-10 text-xl font-bold text-ink">Related guides</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {related.map((g) => (
          <Link key={g.slug} href={`/guides/${g.slug}`}>
            <Card className="h-full p-5 transition hover:shadow-pop">
              <Badge tone="teal" className="capitalize">{g.category === "storm" ? "Storms" : g.category}</Badge>
              <h3 className="mt-2.5 text-sm font-semibold text-ink">{g.title}</h3>
              <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-accent">
                Read guide <ArrowRight size={14} aria-hidden />
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </DashboardShell>
  );
}
