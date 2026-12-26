"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Circle, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Badge, Card, DemoBanner, EmptyState, ProgressBar, SectionTitle, btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";
import { CATEGORY_LABELS } from "@/lib/data";
import { logActivity, loadTasks, saveTasks, uid, useLocalState } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/cn";
import type { PreparednessTask, Priority, TaskCategory } from "@/lib/types";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TaskCategory[];
const PRIORITY_TONE: Record<Priority, "red" | "amber" | "neutral"> = {
  high: "red",
  medium: "amber",
  low: "neutral",
};

type SortKey = "priority" | "newest" | "title";

export default function PlannerPage() {
  const { value: tasks, update } = useLocalState(loadTasks, saveTasks);
  const [filter, setFilter] = useState<TaskCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PreparednessTask | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("supplies");
  const [priority, setPriority] = useState<Priority>("medium");
  const [notes, setNotes] = useState("");

  const stats = useMemo(() => {
    const done = tasks.filter((t) => t.completed).length;
    return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }, [tasks]);

  const visible = useMemo(() => {
    const prioRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
    return tasks
      .filter((t) => filter === "all" || t.category === filter)
      .filter((t) => t.title.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => {
        if (sort === "priority") return prioRank[a.priority] - prioRank[b.priority];
        if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
        return a.title.localeCompare(b.title);
      });
  }, [tasks, filter, query, sort]);

  const toggle = (id: string) => {
    update((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = { ...t, completed: !t.completed, updatedAt: new Date().toISOString() };
        logActivity("task", `${next.completed ? "Completed" : "Reopened"}: ${t.title}`);
        return next;
      })
    );
  };

  const remove = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    update((prev) => prev.filter((t) => t.id !== id));
    if (task) logActivity("task", `Removed task: ${task.title}`);
  };

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setCategory("supplies");
    setPriority("medium");
    setNotes("");
    setShowForm(true);
  };

  const openEdit = (t: PreparednessTask) => {
    setEditing(t);
    setTitle(t.title);
    setCategory(t.category);
    setPriority(t.priority);
    setNotes(t.notes ?? "");
    setShowForm(true);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      update((prev) =>
        prev.map((t) =>
          t.id === editing.id
            ? { ...t, title: title.trim(), category, priority, notes: notes.trim() || undefined, updatedAt: new Date().toISOString() }
            : t
        )
      );
      logActivity("task", `Edited task: ${title.trim()}`);
    } else {
      const task: PreparednessTask = {
        id: uid(),
        title: title.trim(),
        category,
        priority,
        notes: notes.trim() || undefined,
        completed: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      update((prev) => [task, ...prev]);
      logActivity("task", `Added task: ${task.title}`);
    }
    setShowForm(false);
  };

  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="Tasks are saved locally in this browser. Connect Supabase to sync them to your account." />
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle title="Smart Preparedness Planner" subtitle="Plan, track and complete your household preparedness tasks." />
        <button type="button" onClick={openNew} className={btnPrimary}>
          <Plus size={16} aria-hidden /> Add task
        </button>
      </div>

      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">
              {stats.done} of {stats.total} tasks completed
            </p>
            <p className="text-[13px] text-muted">{stats.pct}% complete</p>
          </div>
          <Badge tone={stats.pct >= 80 ? "teal" : stats.pct >= 40 ? "blue" : "amber"}>
            {stats.pct >= 80 ? "Well prepared" : stats.pct >= 40 ? "Making progress" : "Getting started"}
          </Badge>
        </div>
        <ProgressBar value={stats.pct} className="mt-3" tone={stats.pct >= 80 ? "teal" : "blue"} />
      </Card>

      {/* Controls */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks…"
            aria-label="Search tasks"
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          Sort
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort tasks"
            className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="priority">Priority</option>
            <option value="newest">Newest</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Category filters">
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
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      {/* Task list */}
      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CheckCircle2 size={28} />}
            title="No tasks match"
            description="Try a different search or category, or add a new preparedness task to get started."
            action={
              <button type="button" onClick={openNew} className={btnPrimary}>
                <Plus size={16} aria-hidden /> Add a task
              </button>
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((t) => (
            <li key={t.id} className={cn("rounded-2xl border border-line bg-surface p-4 shadow-card transition", t.completed && "opacity-70")}>
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggle(t.id)}
                  aria-label={t.completed ? `Mark "${t.title}" as incomplete` : `Mark "${t.title}" as complete`}
                  className={cn("mt-0.5 shrink-0 rounded-full transition", t.completed ? "text-accent" : "text-muted hover:text-accent")}
                >
                  {t.completed ? <CheckCircle2 size={24} aria-hidden /> : <Circle size={24} aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] font-medium text-ink", t.completed && "line-through")}>{t.title}</p>
                  {t.notes && <p className="mt-0.5 text-[13px] text-muted">{t.notes}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone="neutral">{CATEGORY_LABELS[t.category]}</Badge>
                    <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority} priority</Badge>
                    {t.completed && <Badge tone="teal">Completed</Badge>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => openEdit(t)} aria-label={`Edit "${t.title}"`} className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-ink">
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button type="button" onClick={() => remove(t.id)} aria-label={`Delete "${t.title}"`} className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-brand-red">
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={editing ? "Edit task" : "Add task"}>
          <form onSubmit={submit} className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-pop">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">{editing ? "Edit task" : "Add preparedness task"}</h2>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close form" className="rounded-lg p-1.5 text-muted hover:bg-surface2">
                <X size={18} aria-hidden />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="task-title" className={labelCls}>Task</label>
                <input id="task-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Charge power bank and test torch" className={inputCls} autoFocus />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="task-category" className={labelCls}>Category</label>
                  <select id="task-category" value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)} className={inputCls}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="task-priority" className={labelCls}>Priority</label>
                  <select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls}>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="task-notes" className={labelCls}>Notes (optional)</label>
                <textarea id="task-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Any details…" className={inputCls} />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>{editing ? "Save changes" : "Add task"}</button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
