"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthError, AuthFooter, AuthShell, DemoSessionForm, Spinner, SupabaseSetupNotice } from "@/components/AuthCard";
import { signIn } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { inputCls, labelCls } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
