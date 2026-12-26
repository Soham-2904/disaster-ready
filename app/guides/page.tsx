"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, BookOpen, Search } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, EmptyState, SectionTitle } from "@/components/ui";
import { GUIDES } from "@/lib/data";
import { logActivity, loadBookmarks, saveBookmarks, useLocalState } from "@/lib/store";
import { cn } from "@/lib/cn";

const CATEGORIES = ["all", "flood", "earthquake", "wildfire", "storm", "general"] as const;

export default function GuidesPage() {
  const { value: bookmarks, update: setBookmarks } = useLocalState(loadBookmarks, saveBookmarks);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("all");
  const [savedOnly, setSavedOnly] = useState(false);

  const visible = useMemo(
    () =>
      GUIDES.filter((g) => category === "all" || g.category === category)
        .filter((g) => !savedOnly || bookmarks.includes(g.slug))
        .filter(
          (g) =>
            query.trim() === "" ||
            g.title.toLowerCase().includes(query.toLowerCase()) ||
            g.summary.toLowerCase().includes(query.toLowerCase())
        ),
    [category, query, savedOnly, bookmarks]
  );

  const toggleBookmark = (slug: string, title: string) => {
    const has = bookmarks.includes(slug);
    setBookmarks(has ? bookmarks.filter((s) => s !== slug) : [...bookmarks, slug]);
    logActivity("guide", `${has ? "Removed bookmark" : "Bookmarked"}: ${title}`);
  };

  return (
    <DashboardShell>
      <SectionTitle
        title="Disaster Safety Education Centre"
        subtitle="Evidence-based guidance aligned with official emergency-management agencies. Saved guides are available offline."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides…"
            aria-label="Search safety guides"
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </div>
        <button
          type="button"
          onClick={() => setSavedOnly((v) => !v)}
          aria-pressed={savedOnly}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition",
            savedOnly ? "border-accent bg-[var(--accent-soft)] text-accent" : "border-line bg-surface text-muted hover:text-ink"
          )}
        >
          <Bookmark size={15} aria-hidden /> Saved only
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Guide category filters">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            aria-pressed={category === c}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[13px] font-medium capitalize transition",
              category === c ? "border-accent bg-[var(--accent-soft)] text-accent" : "border-line bg-surface text-muted hover:text-ink"
            )}
          >
            {c === "all" ? "All guides" : c === "storm" ? "Storms" : c}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen size={28} />}
            title="No guides match your search"
            description="Try different keywords or clear the filters. New guides are added as verified content becomes available."
          />
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((g) => {
            const saved = bookmarks.includes(g.slug);
            return (
              <Card key={g.slug} className="flex flex-col p-6 transition hover:shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <Badge tone="teal" className="capitalize">
                    {g.category === "storm" ? "Storms" : g.category}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(g.slug, g.title)}
                    aria-label={saved ? `Remove bookmark from "${g.title}"` : `Bookmark "${g.title}"`}
                    aria-pressed={saved}
                    className={cn("rounded-lg p-1.5 transition", saved ? "text-accent" : "text-muted hover:text-accent")}
                  >
                    {saved ? <BookmarkCheck size={19} aria-hidden /> : <Bookmark size={19} aria-hidden />}
                  </button>
                </div>
                <Link href={`/guides/${g.slug}`} className="mt-3 flex flex-1 flex-col">
                  <h2 className="text-base font-semibold text-ink hover:text-accent">{g.title}</h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{g.summary}</p>
                  <p className="mt-4 text-[12px] text-muted">
                    {g.readMinutes} min read · Updated {g.updatedAt}
                    {saved && " · Saved for offline"}
                  </p>
                </Link>
              </Card>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
