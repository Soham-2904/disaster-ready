"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthError, AuthFooter, AuthShell, AuthSuccess, DemoSessionForm, Spinner, SupabaseSetupNotice } from "@/components/AuthCard";
import { signIn } from "@/lib/auth";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { inputCls, labelCls } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Sign-up confirmation links redirect here as ?confirmed=1. supabase-js
   * exchanges the token in the URL for a session on load, so if that worked the
   * user is already signed in and we can go straight to the dashboard. If it
   * didn't (expired link, or the project has confirmation handled elsewhere),
   * we say so plainly instead of showing a silent login form.
   */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("confirmed") !== "1") return;

    setNotice("Your email address is confirmed. You’re signed in.");
    let cancelled = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) return;
      const { data } = await sb.auth.getSession();
      if (cancelled) return;
      if (data.session) {
        router.replace("/dashboard");
      } else {
        setNotice("Your email address is confirmed. Please log in to continue.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight text-ink">Welcome back</h1>
      <p className="mt-1 text-sm text-muted">Sign in to continue your preparedness journey.</p>

      <div className="mt-5">
        <SupabaseSetupNotice />
      </div>

      {notice && <AuthSuccess message={notice} />}
      {error && <AuthError message={error} />}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="email" className={labelCls}>Email address</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-[13px] font-medium text-ink">Password</label>
            <Link href="/forgot-password" className="text-[13px] font-medium text-accent hover:underline">
              Forgot password?
            </Link>
          </div>
          <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
        </div>
        <button type="submit" disabled={busy || !isSupabaseConfigured} className="w-full rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? <Spinner label="Signing in…" /> : "Login"}
        </button>
        {!isSupabaseConfigured && (
          <p className="text-center text-[12px] text-muted">
            Login is disabled until Supabase is configured — use the demo session below instead.
          </p>
        )}
      </form>

      <DemoSessionForm />
      <AuthFooter prompt="New to DisasterReady?" link="/register" linkLabel="Create an account" />
    </AuthShell>
  );
}
