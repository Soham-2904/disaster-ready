"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { DEMO_RESOURCES } from "@/lib/data";
import type { ResourceType } from "@/lib/types";
import { EmptyState, Badge } from "./ui";
import { cn } from "@/lib/cn";

/**
 * Leaflet map loaded client-side only (SSR-safe). All markers are
 * demonstration locations and are labelled as such — never presented as
 * verified emergency facilities.
 */
const LeafletMap = dynamic(() => import("./LeafletMap"), { ssr: false });

const FILTERS: { value: ResourceType | "all"; label: string }[] = [
  { value: "all", label: "All resources" },
  { value: "shelter", label: "Shelters" },
  { value: "hospital", label: "Hospitals" },
  { value: "fire", label: "Fire stations" },
  { value: "public", label: "Public resources" },
];

export function MapView() {
  const [filter, setFilter] = useState<ResourceType | "all">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      DEMO_RESOURCES.filter(
        (r) =>
          (filter === "all" || r.type === filter) &&
          (query.trim() === "" ||
            r.name.toLowerCase().includes(query.toLowerCase()) ||
            r.area.toLowerCase().includes(query.toLowerCase()))
      ),
    [filter, query]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search demonstration locations…"
            aria-label="Search map resources"
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Resource category filters">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
                filter === f.value
                  ? "border-accent bg-[var(--accent-soft)] text-accent"
                  : "border-line bg-surface text-muted hover:text-ink"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line shadow-card">
        <LeafletMap resources={filtered} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="amber">Demonstration data</Badge>
        <p className="text-[13px] text-muted">
          All markers are fictional demonstration locations. In production, this map will
          integrate verified datasets from official sources.
        </p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<MapPin size={28} />}
          title="No demonstration locations match"
          description="Try a different search term or category. Verified emergency resource data is not yet connected — this is the expected empty state until official datasets are integrated."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((r) => (
            <li key={r.id} className="rounded-xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">{r.name}</h3>
                <Badge tone="neutral">{r.type}</Badge>
              </div>
              <p className="mt-1 text-[13px] text-muted">{r.area}</p>
              <p className="mt-1.5 text-[12px] italic text-muted">{r.note}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
