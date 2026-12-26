"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Card, CardHeader } from "./ui";
import { cn } from "@/lib/cn";
import { getSyncState, subscribeSync, type RemoteSyncState } from "@/lib/store";

type IntegrationState = "connected" | "not_configured" | "failed";

interface StatusEntry {
  state: IntegrationState;
  detail: string;
  checkedAt: string;
  meta?: Record<string, string>;
}

interface StatusPayload {
  supabase: StatusEntry;
  gemini: StatusEntry;
  checkedAt: string;
}

const LABEL: Record<IntegrationState, string> = {
  connected: "Connected",
  not_configured: "Not configured",
  failed: "Connection failed",
};

const TONE: Record<IntegrationState, { dot: string; text: string; border: string; bg: string }> = {
  connected: {
    dot: "bg-brand-teal",
    text: "text-brand-teal",
    border: "border-brand-teal/40",
    bg: "bg-brand-teal/10",
  },
  not_configured: {
    dot: "bg-brand-orange",
    text: "text-brand-orange",
    border: "border-brand-orange/40",
    bg: "bg-brand-orange/10",
  },
  failed: {
    dot: "bg-brand-red",
    text: "text-brand-red",
    border: "border-brand-red/40",
    bg: "bg-brand-red/10",
  },
};

function StateIcon({ state }: { state: IntegrationState }) {
  if (state === "connected") return <CheckCircle2 size={15} aria-hidden className="text-brand-teal" />;
  if (state === "not_configured") return <AlertTriangle size={15} aria-hidden className="text-brand-orange" />;
  return <XCircle size={15} aria-hidden className="text-brand-red" />;
}

function StatusRow({
  icon: Icon,
  title,
  entry,
  hint,
}: {
  icon: typeof Database;
  title: string;
  entry: StatusEntry;
  hint: string;
}) {
  const tone = TONE[entry.state];
  return (
    <div className={cn("rounded-xl border p-4", tone.border, tone.bg)}>
      <div className="flex flex-wrap items-center gap-2">
        <Icon size={16} aria-hidden className="text-ink" />
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <span
          className={cn(
            "ml-auto inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[12px] font-semibold",
            tone.text
          )}
        >
          <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
          {LABEL[entry.state]}
        </span>
      </div>
      <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-relaxed text-ink">
        <StateIcon state={entry.state} />
        <span>{entry.detail}</span>
      </p>
      <p className="mt-2 text-[11.5px] text-muted">
        Verified by a live request at {new Date(entry.checkedAt).toLocaleTimeString()}
        {entry.meta?.model ? ` · model: ${entry.meta.model}` : ""}
        {entry.meta?.schema ? ` · schema: ${entry.meta.schema}` : ""}
      </p>
      {entry.state !== "connected" && (
        <p className="mt-2 rounded-lg bg-surface px-3 py-2 text-[12px] leading-relaxed text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Displays the result of real, server-side connection checks for Supabase and
 * Gemini. Never renders credentials — only states, messages and model names.
 */
export function IntegrationStatus({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sync, setSync] = useState<RemoteSyncState>(getSyncState());

  useEffect(() => subscribeSync(setSync), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (!res.ok) throw new Error(`Status endpoint returned HTTP ${res.status}`);
      setData((await res.json()) as StatusPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the connection checks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card>
      <CardHeader
        title="Integration status"
        subtitle="Live checks against Supabase and Gemini — not just whether a variable is set"
        action={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface2 px-3 py-1.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={14} aria-hidden className="animate-spin motion-reduce:animate-none" />
            ) : (
              <RefreshCw size={14} aria-hidden />
            )}
            {loading ? "Checking…" : "Re-check"}
          </button>
        }
      />
      <div className="space-y-3 p-5" role="status" aria-live="polite">
        {loading && !data && (
          <p className="text-[13px] text-muted">Running connection checks…</p>
        )}

        {error && (
          <p className="rounded-xl border border-brand-red/40 bg-brand-red/10 px-3.5 py-3 text-[13px] text-ink">
            {error}
          </p>
        )}

        {data && (
          <>
            <StatusRow
              icon={Database}
              title="Supabase (auth + database)"
              entry={data.supabase}
              hint="Where to get it: Supabase dashboard → your project → Project Settings → API. Copy the Project URL and the anon/publishable key into NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then run supabase/migrations/001_initial_schema.sql in the SQL Editor."
            />
            <StatusRow
              icon={Sparkles}
              title="Gemini AI assistant"
              entry={data.gemini}
              hint="Where to get it: Google AI Studio → Get API key. Set GEMINI_API_KEY (server-side only) and optionally GEMINI_MODEL to a model your key can access, then redeploy or restart the server."
            />

            {!compact && (
              <p className="text-[12px] text-muted">
                Authed database writes:{" "}
                {sync.state === "synced" && (
                  <span className="text-brand-teal">
                    last write succeeded at {new Date(sync.at).toLocaleTimeString()}
                  </span>
                )}
                {sync.state === "syncing" && <span className="text-muted">in progress…</span>}
                {sync.state === "idle" && <span>no remote writes yet in this session</span>}
                {sync.state === "error" && (
                  <span className="text-brand-red">failed — {sync.message}</span>
                )}
              </p>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
