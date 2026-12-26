"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Circle, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, DemoBanner, EmptyState, ProgressBar, SectionTitle, btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";
import { KIT_CATEGORY_LABELS } from "@/lib/data";
import { logActivity, loadKit, saveKit, uid, useLocalState } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/cn";
import type { KitCategory, KitItem } from "@/lib/types";

const CATEGORIES = Object.keys(KIT_CATEGORY_LABELS) as KitCategory[];

export default function KitPage() {
  const { value: items, update } = useLocalState(loadKit, saveKit);
  const [filter, setFilter] = useState<KitCategory | "all">("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<KitItem | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<KitCategory>("food-water");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const stats = useMemo(() => {
    const ready = items.filter((i) => i.ready).length;
    return { ready, total: items.length, pct: items.length ? Math.round((ready / items.length) * 100) : 0 };
  }, [items]);

  const byCategory = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const inCat = items.filter((i) => i.category === c);
        const ready = inCat.filter((i) => i.ready).length;
        return { category: c, total: inCat.length, ready, pct: inCat.length ? Math.round((ready / inCat.length) * 100) : 0 };
      }),
    [items]
  );

  const visible = items.filter((i) => filter === "all" || i.category === filter);

  const toggleReady = (id: string) => {
    update((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const next = { ...i, ready: !i.ready, updatedAt: new Date().toISOString() };
        logActivity("kit", `${next.ready ? "Packed" : "Unpacked"}: ${i.name}`);
        return next;
      })
    );
  };

  const remove = (id: string) => {
    const item = items.find((i) => i.id === id);
    update((prev) => prev.filter((i) => i.id !== id));
    if (item) logActivity("kit", `Removed from kit: ${item.name}`);
  };

  const openNew = () => {
    setEditing(null);
    setName("");
    setCategory("food-water");
    setQuantity(1);
    setNotes("");
    setShowForm(true);
  };

  const openEdit = (i: KitItem) => {
    setEditing(i);
    setName(i.name);
    setCategory(i.category);
    setQuantity(i.quantity);
    setNotes(i.notes ?? "");
    setShowForm(true);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      update((prev) =>
        prev.map((i) =>
          i.id === editing.id
            ? { ...i, name: name.trim(), category, quantity, notes: notes.trim() || undefined, updatedAt: new Date().toISOString() }
            : i
        )
      );
      logActivity("kit", `Edited kit item: ${name.trim()}`);
    } else {
      const item: KitItem = {
        id: uid(),
        name: name.trim(),
        category,
        quantity,
        notes: notes.trim() || undefined,
        ready: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      update((prev) => [item, ...prev]);
      logActivity("kit", `Added to kit: ${item.name}`);
    }
    setShowForm(false);
  };

  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="Kit contents are saved locally in this browser. Connect Supabase to sync them to your account." />
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle title="Emergency Kit Builder" subtitle="Build and track a 72-hour household emergency kit." />
        <button type="button" onClick={openNew} className={btnPrimary}>
          <Plus size={16} aria-hidden /> Add supply
        </button>
      </div>

      {/* Readiness summary */}
      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">
              {stats.ready} of {stats.total} supplies ready
            </p>
            <p className="text-[13px] text-muted">Overall kit readiness: {stats.pct}%</p>
          </div>
          <Badge tone={stats.pct >= 80 ? "teal" : stats.pct >= 40 ? "blue" : "amber"}>
            {stats.pct >= 80 ? "Kit nearly complete" : stats.pct >= 40 ? "Kit in progress" : "Kit just started"}
          </Badge>
        </div>
        <ProgressBar value={stats.pct} className="mt-3" tone={stats.pct >= 80 ? "teal" : "blue"} />
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {byCategory.map((c) => (
            <div key={c.category} className="rounded-xl bg-surface2 p-3.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-ink">{KIT_CATEGORY_LABELS[c.category]}</span>
                <span className="text-muted">{c.ready}/{c.total}</span>
              </div>
              <ProgressBar value={c.pct} className="mt-2" tone={c.pct === 100 ? "teal" : "blue"} />
            </div>
          ))}
        </div>
      </Card>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Kit category filters">
        <button
          type="button"
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
            filter === "all" ? "border-accent bg-[var(--accent-soft)] text-accent" : "border-line bg-surface text-muted hover:text-ink"
          )}
        >
          All categories
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            aria-pressed={filter === c}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
              filter === c ? "border-accent bg-[var(--accent-soft)] text-accent" : "border-line bg-surface text-muted hover:text-ink"
            )}
          >
            {KIT_CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Package size={28} />}
            title="No supplies in this category"
            description="Add supplies to build a complete 72-hour emergency kit for your household."
            action={
              <button type="button" onClick={openNew} className={btnPrimary}>
                <Plus size={16} aria-hidden /> Add a supply
              </button>
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visible.map((i) => (
            <li key={i.id} className={cn("rounded-2xl border border-line bg-surface p-4 shadow-card", i.ready && "opacity-75")}>
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleReady(i.id)}
                  aria-label={i.ready ? `Mark "${i.name}" as not ready` : `Mark "${i.name}" as ready`}
                  className={cn("mt-0.5 shrink-0 transition", i.ready ? "text-accent" : "text-muted hover:text-accent")}
                >
                  {i.ready ? <CheckCircle2 size={24} aria-hidden /> : <Circle size={24} aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] font-medium text-ink", i.ready && "line-through")}>{i.name}</p>
                  {i.notes && <p className="mt-0.5 text-[13px] text-muted">{i.notes}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone="neutral">{KIT_CATEGORY_LABELS[i.category]}</Badge>
                    <Badge tone="blue">Qty {i.quantity}</Badge>
                    {i.ready && <Badge tone="teal">Ready</Badge>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => openEdit(i)} aria-label={`Edit "${i.name}"`} className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-ink">
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button type="button" onClick={() => remove(i.id)} aria-label={`Remove "${i.name}"`} className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-brand-red">
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Add / edit form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={editing ? "Edit supply" : "Add supply"}>
          <form onSubmit={submit} className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-pop">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">{editing ? "Edit supply" : "Add emergency supply"}</h2>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close form" className="rounded-lg p-1.5 text-muted hover:bg-surface2">
                <X size={18} aria-hidden />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="kit-name" className={labelCls}>Supply</label>
                <input id="kit-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bottled water (1L)" className={inputCls} autoFocus />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="kit-category" className={labelCls}>Category</label>
                  <select id="kit-category" value={category} onChange={(e) => setCategory(e.target.value as KitCategory)} className={inputCls}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{KIT_CATEGORY_LABELS[c]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="kit-qty" className={labelCls}>Quantity</label>
                  <input id="kit-qty" type="number" min={1} max={999} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
                </div>
              </div>
              <div>
                <label htmlFor="kit-notes" className={labelCls}>Notes (optional)</label>
                <textarea id="kit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Expiry date, location…" className={inputCls} />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>{editing ? "Save changes" : "Add supply"}</button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
