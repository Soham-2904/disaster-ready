import { NextResponse } from "next/server";

/**
 * Integration status endpoint.
 *
 * These are REAL checks: the route performs authenticated calls to the
 * configured services instead of only reporting whether an environment
 * variable exists. Secrets never leave the server — only states, short
 * messages and non-sensitive metadata are returned.
 *
 * States: "connected" | "not_configured" | "failed"
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type IntegrationState = "connected" | "not_configured" | "failed";

interface IntegrationStatus {
  state: IntegrationState;
  detail: string;
  checkedAt: string;
  meta?: Record<string, string>;
}

const TIMEOUT_MS = 8000;

/**
 * Runtime env read. Bracket access avoids Next's build-time inlining of
 * NEXT_PUBLIC_* literals, so these checks reflect the values the server is
 * actually running with (and a redeploy is not needed just to re-check).
 */
function env(name: string): string | undefined {
  const value = process.env[name];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/**
 * PostgREST accepts the publishable key on its own via `apikey`. Legacy
 * anon keys are JWTs and are also sent as a bearer token; sending a
 * non-JWT publishable key as `Authorization: Bearer` makes PostgREST try to
 * parse it as a JWT, which it rejects.
 */
function restHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: key };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  return headers;
}

function withTimeout() {
  return AbortSignal.timeout(TIMEOUT_MS);
}

async function checkSupabase(): Promise<IntegrationStatus> {
  const checkedAt = new Date().toISOString();
  const url = env("NEXT_PUBLIC_SUPABASE_URL") ?? env("SUPABASE_URL");
  const key = env("NEXT_PUBLIC_SUPABASE_ANON_KEY") ?? env("SUPABASE_ANON_KEY");

  if (!url || !key) {
    return {
      state: "not_configured",
      detail:
        "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are not set. The app runs in clearly-labelled demo mode.",
      checkedAt,
    };
  }

  if (!/^https?:\/\//i.test(url)) {
    return {
      state: "failed",
      detail: "NEXT_PUBLIC_SUPABASE_URL must start with https:// (take it from Supabase → Project Settings → API).",
      checkedAt,
    };
  }

  try {
    // 1. Is the Auth (GoTrue) service reachable with this anon key?
    const health = await fetch(`${url.replace(/\/$/, "")}/auth/v1/health`, {
      headers: { apikey: key },
      signal: withTimeout(),
      cache: "no-store",
    });

    if (health.status === 401 || health.status === 403) {
      return {
        state: "failed",
        detail: "Supabase rejected the anon/publishable key. Re-copy it from Supabase → Project Settings → API keys.",
        checkedAt,
      };
    }
    if (!health.ok) {
      return {
        state: "failed",
        detail: `Supabase auth endpoint answered HTTP ${health.status}. Check that the project is running and the URL is correct.`,
        checkedAt,
      };
    }

    // 2. Have the migrations been applied, and can the Data API reach the
    //    tables? The probe deliberately targets public.demo_alerts — the
    //    read-only, explicitly-labelled demonstration feed whose RLS policy is
    //    "for select using (true)". It therefore proves schema + privileges
    //    without ever touching a private user table, and it cannot read any
    //    personal record even if the anon key is published.
    const table = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/demo_alerts?select=is_demo&limit=1`,
      {
        headers: restHeaders(key),
        signal: withTimeout(),
        cache: "no-store",
      }
    );

    let bodyText = "";
    let bodyCode: string | undefined;
    try {
      bodyText = await table.text();
      const parsed = JSON.parse(bodyText) as { code?: string; message?: string };
      bodyCode = parsed.code;
    } catch {
      /* non-JSON or empty body is fine */
    }

    // Table genuinely absent → migrations not applied yet (PGRST205).
    if (table.status === 404) {
      return {
        state: "failed",
        detail:
          "Supabase is reachable but the DisasterReady tables do not exist yet. Run supabase/migrations/001_initial_schema.sql in the Supabase SQL Editor.",
        checkedAt,
        meta: { schema: "missing" },
      };
    }

    // Tables exist but the role has no table-level privilege (42501). Verified
    // against a live project: PostgREST returns 42501 for existing tables and
    // PGRST205 for missing ones, so the two cases are distinguishable.
    if (table.status === 401 || table.status === 403 || bodyCode === "42501") {
      return {
        state: "failed",
        detail:
          "The tables exist but the anon/authenticated roles have no table privileges, so every read and write is rejected. Run supabase-grants.sql in the Supabase SQL Editor.",
        checkedAt,
        meta: { schema: "present", privileges: "missing" },
      };
    }

    if (!table.ok) {
      return {
        state: "failed",
        detail: `Auth is reachable but the data query returned HTTP ${table.status}.${
          bodyCode === "42703"
            ? " The demo_alerts table exists but its columns differ from the expected schema — re-run 001_initial_schema.sql."
            : ""
        }`,
        checkedAt,
        meta: { schema: bodyCode === "42703" ? "drift" : "unknown" },
      };
    }

    return {
      state: "connected",
      detail:
        "Auth service reachable and the DisasterReady tables respond through Row Level Security. This check reads only the public demonstration feed — no user records.",
      checkedAt,
      meta: { schema: "ok" },
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return {
      state: "failed",
      detail: timedOut
        ? `No response from Supabase within ${TIMEOUT_MS / 1000}s. The project may be paused.`
        : "Could not reach Supabase. Check the project URL and your network.",
      checkedAt,
    };
  }
}

async function checkGemini(): Promise<IntegrationStatus> {
  const checkedAt = new Date().toISOString();
  const key = env("GEMINI_API_KEY");
  const configuredModel = env("GEMINI_MODEL") ?? "gemini-3.8-flash";

  if (!key) {
    return {
      state: "not_configured",
      detail:
        "GEMINI_API_KEY is not set, so /api/chat returns a setup message instead of an answer. All other features keep working.",
      checkedAt,
      meta: { model: configuredModel },
    };
  }

  try {
    // models.list is a real authenticated request; it verifies the key without
    // spending generation quota and lets us confirm the configured model exists.
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`,
      { signal: withTimeout(), cache: "no-store" }
    );

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return {
        state: "failed",
        detail: "Gemini rejected the API key. Create or re-copy a key from Google AI Studio → Get API key.",
        checkedAt,
        meta: { model: configuredModel },
      };
    }
    if (res.status === 429) {
      return {
        state: "failed",
        detail: "Gemini is rate limiting this key right now. The assistant will work again shortly.",
        checkedAt,
        meta: { model: configuredModel },
      };
    }
    if (!res.ok) {
      return {
        state: "failed",
        detail: `Gemini answered HTTP ${res.status}.`,
        checkedAt,
        meta: { model: configuredModel },
      };
    }

    const data = (await res.json()) as { models?: { name?: string }[] };
    const names = (data.models ?? []).map((m) => (m.name ?? "").replace(/^models\//, ""));
    const modelAvailable = names.includes(configuredModel);

    if (!modelAvailable) {
      return {
        state: "failed",
        detail: `The API key works, but GEMINI_MODEL="${configuredModel}" is not offered to this key. Pick a model the key can access (for example gemini-3.8-flash).`,
        checkedAt,
        meta: { model: configuredModel, available: String(names.length) },
      };
    }

    return {
      state: "connected",
      detail: `API key accepted and model "${configuredModel}" is available.`,
      checkedAt,
      meta: { model: configuredModel, available: String(names.length) },
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return {
      state: "failed",
      detail: timedOut
        ? `No response from Gemini within ${TIMEOUT_MS / 1000}s.`
        : "Could not reach the Gemini API. Check the server's network access.",
      checkedAt,
      meta: { model: configuredModel },
    };
  }
}

export async function GET() {
  const [supabase, gemini] = await Promise.all([checkSupabase(), checkGemini()]);

  return NextResponse.json(
    {
      supabase,
      gemini,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
